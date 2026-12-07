from django.test import SimpleTestCase

from .finance_forms import ExpenseForm


class ExpenseFormTests(SimpleTestCase):
    def test_rejects_raw_card_numbers(self):
        form = ExpenseForm({
            'source': 'credit',
            'date': '2026-12-06',
            'description': '0000 0000 0000 0000',
            'amount': '5',
        })
        self.assertFalse(form.is_valid())
        self.assertIn('Remove the card number', form.errors['description'][0])
