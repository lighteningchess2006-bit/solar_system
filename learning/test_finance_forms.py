from datetime import date
from decimal import Decimal
from hashlib import sha256

from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import SimpleTestCase

from .finance_forms import MAX_CSV_BYTES, MAX_CSV_ROWS, ExpenseForm, ExpenseImportForm


class FinanceStatementTests(SimpleTestCase):
    def import_form(self, content):
        return ExpenseImportForm(
            {'source': 'opal'},
            {'file': SimpleUploadedFile('statement.csv', content)},
        )

    def test_reads_utf8_bom_australian_dates_and_signed_decimal_amounts(self):
        content = (
            '\ufeffDate,Description,Amount,Category\r\n'
            '06/12/2026,"Train, day fare",5.60,Travel\r\n'
            '2026-12-07,Café refund,-2.30,\r\n'
        ).encode('utf-8')
        form = self.import_form(content)
        self.assertTrue(form.is_valid(), form.errors)
        self.assertEqual(form.cleaned_data['fingerprint'], sha256(content).hexdigest())
        self.assertEqual(form.cleaned_data['rows'], [
            {'date': date(2026, 12, 6), 'description': 'Train, day fare', 'amount': Decimal('5.60'), 'category': 'Travel'},
            {'date': date(2026, 12, 7), 'description': 'Café refund', 'amount': Decimal('-2.30'), 'category': ''},
        ])

    def test_reports_first_bad_row_and_does_not_return_partial_records(self):
        form = self.import_form(b'date,description,amount\n2026-12-06,Train,5.60\n2026-12-07,Refund,0\n')
        self.assertFalse(form.is_valid())
        self.assertIn('Line 3', form.errors['file'][0])
        self.assertIn('other than zero', form.errors['file'][0])
        self.assertNotIn('rows', form.cleaned_data)

    def test_rejects_unknown_headers_and_raw_card_numbers(self):
        header = self.import_form(b'date,description,amount,card_number\n2026-12-06,Train,5.60,0000\n')
        self.assertFalse(header.is_valid())
        self.assertIn('CSV headers', header.errors['file'][0])
        form = ExpenseForm({'source': 'credit', 'date': '2026-12-06', 'description': '0000 0000 0000 0000', 'amount': '5'})
        self.assertFalse(form.is_valid())
        self.assertIn('Remove the card number', form.errors['description'][0])

    def test_rejects_oversized_files_and_row_counts(self):
        too_many = b'date,description,amount\n' + b'2026-12-06,Train,5.60\n' * (MAX_CSV_ROWS + 1)
        cases = [(b'q' * (MAX_CSV_BYTES + 1), '256 KB'), (too_many, '1,000 transactions')]
        for content, error in cases:
            with self.subTest(error=error):
                form = self.import_form(content)
                self.assertFalse(form.is_valid())
                self.assertIn(error, form.errors['file'][0])
