from decimal import Decimal

from django.contrib.auth import get_user_model
from django.test import TestCase
from django.urls import reverse

from .models import FinanceExpense


class FinanceTests(TestCase):
    def setUp(self):
        users = get_user_model().objects
        self.alex = users.create_user(username='alex')
        self.tay = users.create_user(username='tay')
        self.url = reverse('learning:finance')

    def test_finance_requires_authentication(self):
        self.assertRedirects(self.client.get(self.url), reverse('learning:login') + '?next=' + self.url)
        self.assertEqual(self.client.post(self.url, {'action': 'add'}).status_code, 302)
        self.assertFalse(FinanceExpense.objects.exists())

    def test_manual_spending_and_refunds_are_private(self):
        FinanceExpense.objects.create(
            user=self.tay, source='debit', date='2026-12-05',
            description='Private transaction', amount=Decimal('99.50'),
        )
        self.client.force_login(self.alex)
        for source, amount, description in (
            ('debit', '32.10', 'Bookstore'),
            ('debit', '-5.20', 'Partial refund'),
            ('credit', '4.15', 'Stationery'),
        ):
            result = self.client.post(self.url, {
                'action': 'add', 'source': source, 'date': '2026-12-05',
                'description': description, 'amount': amount, 'category': 'School',
            })
            self.assertRedirects(result, self.url, fetch_redirect_response=False)

        dashboard = self.client.get(self.url)
        self.assertContains(dashboard, 'Bookstore')
        self.assertNotContains(dashboard, 'Private transaction')
        self.assertIn('private', dashboard['Cache-Control'])
        self.assertIn('no-store', dashboard['Cache-Control'])
        self.assertEqual(dashboard.context['overall'], {
            'spent': Decimal('36.25'), 'refunds': Decimal('5.20'), 'net': Decimal('31.05'),
        })
        debit = next(total for total in dashboard.context['totals'] if total['label'] == 'Debit card')
        self.assertEqual(debit['net'], Decimal('26.90'))

    def test_cash_amounts_are_editable_and_private(self):
        self.client.force_login(self.alex)
        for on_hand, spent in (('40.50', '12.75'), ('25.00', '20.25')):
            response = self.client.post(self.url, {
                'action': 'cash', 'on_hand': on_hand, 'spent': spent,
            })
            self.assertRedirects(response, self.url)

        dashboard = self.client.get(self.url)
        self.assertEqual(dashboard.context['cash_form']['on_hand'].value(), Decimal('25.00'))
        self.assertEqual(dashboard.context['overall']['spent'], Decimal('20.25'))

        invalid = self.client.post(self.url, {'action': 'cash', 'on_hand': '-1', 'spent': '50'})
        self.assertIn('on_hand', invalid.context['cash_form'].errors)
        self.assertEqual(invalid.context['overall']['spent'], Decimal('20.25'))
        self.assertEqual(self.client.get(self.url).context['overall']['spent'], Decimal('20.25'))

        self.client.force_login(self.tay)
        dashboard = self.client.get(self.url)
        self.assertEqual(dashboard.context['cash_form']['on_hand'].value(), 0)
        self.assertEqual(dashboard.context['overall']['spent'], Decimal('0.00'))

    def test_income_updates_profit_and_loss_from_net_spending(self):
        self.client.force_login(self.alex)
        FinanceExpense.objects.create(
            user=self.alex, source='opal', date='2026-12-05',
            description='Previously imported fare', amount=Decimal('12.75'), import_key='existing:1',
        )
        FinanceExpense.objects.create(
            user=self.alex, source='opal', date='2026-12-05',
            description='Partial refund', amount=Decimal('-2.50'),
        )
        self.assertRedirects(self.client.post(self.url, {
            'action': 'cash', 'on_hand': '41.75', 'spent': '8.25',
        }), self.url)

        for amount, profit, loss in (
            ('25.00', '6.50', '0.00'),
            ('15.00', '0.00', '3.50'),
            ('0.00', '0.00', '18.50'),
        ):
            with self.subTest(amount=amount):
                self.assertRedirects(self.client.post(self.url, {
                    'action': 'income', 'amount': amount,
                }), self.url)
                dashboard = self.client.get(self.url)
                self.assertEqual(dashboard.context['income_form']['amount'].value(), Decimal(amount))
                self.assertEqual(dashboard.context['profit'], Decimal(profit))
                self.assertEqual(dashboard.context['loss'], Decimal(loss))
                self.assertContains(dashboard, 'Previously imported fare')
                self.assertNotContains(dashboard, 'Import CSV')

    def test_income_is_private_and_rejects_negative_amounts(self):
        self.client.force_login(self.alex)
        self.assertRedirects(self.client.post(self.url, {'action': 'income', 'amount': '25.00'}), self.url)

        invalid = self.client.post(self.url, {'action': 'income', 'amount': '-1'})
        self.assertIn('amount', invalid.context['income_form'].errors)
        self.assertEqual(invalid.context['profit'], Decimal('25.00'))
        self.assertEqual(self.client.get(self.url).context['profit'], Decimal('25.00'))

        self.client.force_login(self.tay)
        dashboard = self.client.get(self.url)
        self.assertEqual(dashboard.context['income_form']['amount'].value(), Decimal('0.00'))
        self.assertEqual(dashboard.context['profit'], Decimal('0.00'))
        self.assertEqual(dashboard.context['loss'], Decimal('0.00'))

    def test_manual_profit_and_loss_save_independently_and_allow_calculated_values(self):
        self.client.force_login(self.alex)
        FinanceExpense.objects.create(
            user=self.alex, source='debit', date='2026-12-05',
            description='Bookstore', amount=Decimal('18.50'),
        )
        self.assertRedirects(self.client.post(self.url, {'action': 'income', 'amount': '25.00'}), self.url)

        for metric, amount, profit, loss in (
            ('profit_override', '12.34', '12.34', '0.00'),
            ('loss_override', '5.67', '12.34', '5.67'),
            ('profit_override', '', '6.50', '5.67'),
        ):
            with self.subTest(metric=metric, amount=amount):
                response = self.client.post(self.url, {'action': 'income', 'metric': metric, 'amount': amount})
                self.assertRedirects(response, f'{self.url}?edit={metric}#income-heading')
                dashboard = self.client.get(self.url)
                self.assertEqual(dashboard.context['profit'], Decimal(profit))
                self.assertEqual(dashboard.context['loss'], Decimal(loss))

        invalid = self.client.post(self.url, {'action': 'income', 'metric': 'loss_override', 'amount': '-1'})
        self.assertEqual(invalid.status_code, 200)
        self.assertEqual(invalid.context['loss'], Decimal('5.67'))
        self.assertEqual(self.client.get(self.url).context['loss'], Decimal('5.67'))

        self.assertRedirects(self.client.post(self.url, {'action': 'income', 'amount': '15.00'}), self.url)
        for amount, loss in (('0.00', '0.00'), ('', '3.50')):
            with self.subTest(amount=amount):
                response = self.client.post(self.url, {
                    'action': 'income', 'metric': 'loss_override', 'amount': amount,
                })
                self.assertRedirects(response, f'{self.url}?edit=loss_override#income-heading')
                self.assertEqual(self.client.get(self.url).context['loss'], Decimal(loss))

    def test_debts_can_be_added_edited_and_removed(self):
        self.client.force_login(self.alex)
        debts_url = f'{self.url}#debts-heading'
        for name, amount in (('Bike loan', '24.50'), ('School supplies', '11.75')):
            response = self.client.post(self.url, {'action': 'save_debt', 'name': name, 'amount': amount})
            self.assertRedirects(response, debts_url)

        dashboard = self.client.get(self.url)
        self.assertEqual(dashboard.context['debt_total'], Decimal('36.25'))
        self.assertContains(dashboard, 'Bike loan')
        debt = next(debt for debt in dashboard.context['debts'] if debt.name == 'Bike loan')

        editor = self.client.get(self.url, {'edit_debt': debt.pk})
        self.assertEqual(editor.context['debt_form']['name'].value(), 'Bike loan')
        self.assertEqual(editor.context['debt_form']['amount'].value(), Decimal('24.50'))
        response = self.client.post(self.url, {
            'action': 'save_debt', 'debt_id': debt.pk, 'name': 'Bike repair', 'amount': '20.00',
        })
        self.assertRedirects(response, debts_url)

        dashboard = self.client.get(self.url)
        self.assertEqual(dashboard.context['debt_total'], Decimal('31.75'))
        self.assertContains(dashboard, 'Bike repair')
        self.assertNotContains(dashboard, 'Bike loan')

        response = self.client.post(self.url, {'action': 'remove_debt', 'debt_id': debt.pk})
        self.assertRedirects(response, debts_url)
        dashboard = self.client.get(self.url)
        self.assertEqual(dashboard.context['debt_total'], Decimal('11.75'))
        self.assertNotContains(dashboard, 'Bike repair')

    def test_debts_are_private_and_require_positive_amounts(self):
        self.client.force_login(self.alex)
        response = self.client.post(self.url, {'action': 'save_debt', 'name': 'Private debt', 'amount': '5.50'})
        self.assertRedirects(response, f'{self.url}#debts-heading')
        debt = next(iter(self.client.get(self.url).context['debts']))

        for amount in ('0', '-1'):
            with self.subTest(amount=amount):
                invalid = self.client.post(self.url, {
                    'action': 'save_debt', 'debt_id': debt.pk, 'name': debt.name, 'amount': amount,
                })
                self.assertIn('amount', invalid.context['debt_form'].errors)
                self.assertEqual(invalid.context['debt_total'], Decimal('5.50'))

        self.client.force_login(self.tay)
        dashboard = self.client.get(self.url)
        self.assertEqual(dashboard.context['debt_total'], Decimal('0.00'))
        self.assertNotContains(dashboard, 'Private debt')
        self.assertEqual(self.client.get(self.url, {'edit_debt': debt.pk}).status_code, 404)
        self.assertEqual(self.client.post(self.url, {
            'action': 'save_debt', 'debt_id': debt.pk, 'name': 'Renamed debt', 'amount': '1.00',
        }).status_code, 404)
        self.assertEqual(self.client.post(self.url, {
            'action': 'remove_debt', 'debt_id': debt.pk,
        }).status_code, 404)

        self.client.force_login(self.alex)
        dashboard = self.client.get(self.url)
        self.assertContains(dashboard, 'Private debt')
        self.assertEqual(dashboard.context['debt_total'], Decimal('5.50'))

    def test_removal_is_owner_only_and_requires_post(self):
        expense = FinanceExpense.objects.create(
            user=self.alex, source='credit', date='2026-12-05',
            description='Notebook', amount=Decimal('8.00'),
        )
        url = reverse('learning:finance_remove', args=[expense.pk])
        self.client.force_login(self.tay)
        self.assertEqual(self.client.post(url).status_code, 404)
        self.client.force_login(self.alex)
        self.assertEqual(self.client.get(url).status_code, 405)
        self.assertRedirects(self.client.post(url), self.url, fetch_redirect_response=False)
        self.assertFalse(FinanceExpense.objects.filter(pk=expense.pk).exists())
