import re
from decimal import Decimal

from django import forms

from .models import FinanceCash, FinanceDebt, FinanceExpense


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


class IncomeForm(forms.Form):
    METRICS = (
        ('amount', 'Income'),
        ('profit_override', 'Profit'),
        ('loss_override', 'Loss'),
    )
    metric = forms.ChoiceField(choices=METRICS, label='Edit', required=False)
    amount = forms.DecimalField(
        max_digits=10, decimal_places=2, min_value=Decimal('0'), required=False,
        label='Amount (AUD)', help_text='Leave Profit or Loss blank to use its calculated amount.',
    )

    def clean_metric(self):
        return self.cleaned_data['metric'] or 'amount'

    def clean(self):
        data = super().clean()
        if data.get('metric') == 'amount' and 'amount' in data and data['amount'] is None:
            self.add_error('amount', 'Enter your total income.')
        return data


class DebtForm(forms.ModelForm):
    class Meta:
        model = FinanceDebt
        fields = ('name', 'amount')
        labels = {'name': 'Who you owe', 'amount': 'Amount owed (AUD)'}
        widgets = {'amount': forms.NumberInput(attrs={'min': '0.01'})}


class ExpenseForm(forms.Form):
    source = forms.ChoiceField(choices=FinanceExpense.Source.choices, label='Card type')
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
