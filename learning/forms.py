from django import forms
from django.contrib.auth.forms import UserCreationForm


class PINField(forms.RegexField):
    def __init__(self, label, *, help_text=''):
        super().__init__(
            regex=r'\A[0-9]{6}\Z',
            label=label,
            help_text=help_text,
            error_messages={'invalid': 'Enter exactly six digits.'},
            widget=forms.PasswordInput(attrs={
                'autocomplete': 'off',
                'inputmode': 'numeric',
                'maxlength': 6,
                'pattern': '[0-9]{6}',
            }),
        )


class PINConfirmationMixin:
    def clean(self):
        cleaned_data = super().clean()
        pin = cleaned_data.get('pin')
        confirmation = cleaned_data.get('pin_confirmation')
        if pin is not None and confirmation is not None and pin != confirmation:
            self.add_error('pin_confirmation', 'The PINs do not match.')
        return cleaned_data


class StudentSignupForm(PINConfirmationMixin, UserCreationForm):
    pin = PINField('PIN', help_text='Choose six digits for future sign-ins.')
    pin_confirmation = PINField('Confirm PIN')


class PINVerificationForm(forms.Form):
    pin = PINField('PIN', help_text='Enter your six-digit PIN.')


class PINSetupForm(PINConfirmationMixin, forms.Form):
    pin = PINField('PIN', help_text='Choose six digits for future sign-ins.')
    pin_confirmation = PINField('Confirm PIN')
