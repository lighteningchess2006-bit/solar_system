import csv
import hashlib
import io
import re

from django import forms

from .models import FinanceCash, FinanceExpense


MAX_CSV_BYTES = 256 * 1024
MAX_CSV_ROWS = 1000
REQUIRED_COLUMNS = {'date', 'description', 'amount'}
CARD_NUMBER = re.compile(r'[0-9](?:[\s-]*[0-9]){12,}')


def reject_card_number(value):
    if CARD_NUMBER.search(value):
        raise forms.ValidationError('Remove the card number and enter only transaction details.')


class CashForm(forms.ModelForm):
    class Meta:
        model = FinanceCash
        fields = ('on_hand', 'spent')
        labels = {'on_hand': 'Cash on hand (AUD)', 'spent': 'Cash spent (AUD)'}
        widgets = {
            'on_hand': forms.NumberInput(attrs={'min': 0}),
            'spent': forms.NumberInput(attrs={'min': 0}),
        }


class ExpenseFields(forms.Form):
    date = forms.DateField(
        input_formats=('%Y-%m-%d', '%d/%m/%Y'),
        widget=forms.DateInput(attrs={'type': 'date'}, format='%Y-%m-%d'),
    )
    description = forms.CharField(max_length=160, validators=[reject_card_number])
    amount = forms.DecimalField(
        max_digits=10, decimal_places=2, label='Amount (AUD)',
        help_text='Use a positive amount for spending and a negative amount for a refund.',
    )
    category = forms.CharField(max_length=60, required=False, validators=[reject_card_number])

    def clean_amount(self):
        amount = self.cleaned_data['amount']
        if not amount:
            raise forms.ValidationError('Enter an amount other than zero.')
        return amount


class ExpenseForm(ExpenseFields):
    source = forms.ChoiceField(choices=FinanceExpense.Source.choices, label='Card type')
    field_order = ('source', 'date', 'description', 'amount', 'category')


def parse_expense_csv(upload):
    if upload.size > MAX_CSV_BYTES:
        raise forms.ValidationError('The CSV must be 256 KB or smaller.')
    try:
        raw = upload.read(MAX_CSV_BYTES + 1)
    except OSError:
        raise forms.ValidationError('The CSV could not be read.') from None
    if len(raw) > MAX_CSV_BYTES:
        raise forms.ValidationError('The CSV must be 256 KB or smaller.')
    try:
        content = raw.decode('utf-8-sig')
    except UnicodeDecodeError:
        raise forms.ValidationError('Use a UTF-8 encoded CSV.') from None

    reader = csv.reader(io.StringIO(content, newline=''), strict=True)
    rows = []
    try:
        columns = [cell.strip().casefold() for cell in next(reader, [])]
        if len(columns) != len(set(columns)) or set(columns) not in (
            REQUIRED_COLUMNS, REQUIRED_COLUMNS | {'category'},
        ):
            raise forms.ValidationError('Use the CSV headers date, description, amount, and optionally category.')

        for row in reader:
            if not row or not any(cell.strip() for cell in row):
                continue
            if len(rows) == MAX_CSV_ROWS:
                raise forms.ValidationError('Import at most 1,000 transactions at a time.')
            if len(row) != len(columns):
                raise forms.ValidationError(f'Line {reader.line_num} has the wrong number of columns.')
            expense = ExpenseFields(dict(zip(columns, row)))
            if not expense.is_valid():
                details = ' '.join(
                    f'{field.capitalize()}. {" ".join(errors)}'
                    for field, errors in expense.errors.items()
                )
                raise forms.ValidationError(f'Line {reader.line_num}. {details}')
            rows.append(expense.cleaned_data)
    except csv.Error:
        raise forms.ValidationError(f'The CSV is malformed near line {reader.line_num}.') from None

    if not rows:
        raise forms.ValidationError('Include at least one transaction row in the CSV.')
    return rows, hashlib.sha256(raw).hexdigest()


class ExpenseImportForm(forms.Form):
    source = forms.ChoiceField(choices=FinanceExpense.Source.choices, label='Card type')
    file = forms.FileField(label='CSV file', widget=forms.FileInput(attrs={'accept': '.csv,text/csv'}))

    def clean(self):
        data = super().clean()
        if upload := data.get('file'):
            try:
                data['rows'], data['fingerprint'] = parse_expense_csv(upload)
            except forms.ValidationError as error:
                self.add_error('file', error)
        return data
