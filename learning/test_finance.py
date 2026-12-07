from decimal import Decimal

from django.contrib.auth import get_user_model
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import Client, TestCase
from django.urls import reverse

from .models import FinanceExpense


class FinanceTests(TestCase):
    def setUp(self):
        users = get_user_model().objects
        self.alex = users.create_user(username='alex')
        self.tay = users.create_user(username='tay')
        self.url = reverse('learning:finance')

    def post_csv(self, client, body, source='opal'):
        return client.post(self.url, {
            'action': 'import',
            'source': source,
            'file': SimpleUploadedFile('transactions.csv', body, content_type='text/csv'),
        })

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

    def test_csv_import_is_atomic_and_repeat_upload_does_not_duplicate_rows(self):
        self.client.force_login(self.alex)
        valid = b'date,description,amount,category\n05/12/2026,Opal fare,2.50,Transport\n'
        invalid = valid + b'not-a-date,Invalid date,3.50,Transport\n'
        self.assertEqual(self.post_csv(self.client, invalid).status_code, 200)
        self.assertFalse(FinanceExpense.objects.exists())

        repeated_fares = valid + b'05/12/2026,Opal fare,2.50,Transport\n'
        for _ in range(2):
            self.assertRedirects(self.post_csv(self.client, repeated_fares), self.url, fetch_redirect_response=False)
        self.assertEqual(FinanceExpense.objects.filter(user=self.alex, source='opal').count(), 2)
        self.assertEqual(self.client.get(self.url).context['overall']['spent'], Decimal('5.00'))

        other_client = Client()
        other_client.force_login(self.tay)
        self.assertRedirects(self.post_csv(other_client, repeated_fares), self.url, fetch_redirect_response=False)
        self.assertEqual(FinanceExpense.objects.filter(user=self.tay).count(), 2)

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
