from datetime import timedelta
from decimal import Decimal

from django.conf import settings
from django.contrib.auth.hashers import check_password, make_password
from django.core.validators import MinValueValidator
from django.db import models, transaction
from django.utils import timezone


class LoginPIN(models.Model):
    MAX_FAILURES = 5
    LOCK_DURATION = timedelta(minutes=15)

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='login_pin',
    )
    pin_hash = models.CharField(max_length=128)
    failed_attempts = models.PositiveSmallIntegerField(default=0)
    locked_until = models.DateTimeField(null=True, blank=True)

    def set_pin(self, raw_pin):
        self.pin_hash = make_password(raw_pin)
        self.failed_attempts = 0
        self.locked_until = None

    @classmethod
    @transaction.atomic
    def verify(cls, user, raw_pin):
        pin = cls.objects.select_for_update().filter(user=user).first()
        if pin is None:
            return 'invalid'

        now = timezone.now()
        if pin.locked_until and pin.locked_until > now:
            return 'locked'

        previous_hash = pin.pin_hash
        if check_password(raw_pin, pin.pin_hash, setter=pin.set_pin):
            if pin.pin_hash != previous_hash or pin.failed_attempts or pin.locked_until:
                pin.failed_attempts = 0
                pin.locked_until = None
                pin.save(update_fields=['pin_hash', 'failed_attempts', 'locked_until'])
            return 'valid'

        pin.failed_attempts = 1 if pin.locked_until else pin.failed_attempts + 1
        pin.locked_until = now + cls.LOCK_DURATION if pin.failed_attempts >= cls.MAX_FAILURES else None
        pin.save(update_fields=['failed_attempts', 'locked_until'])
        return 'locked' if pin.locked_until else 'invalid'


class FinanceCash(models.Model):
    user = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    on_hand = models.DecimalField(
        max_digits=10, decimal_places=2, default=0,
        validators=[MinValueValidator(Decimal('0'))],
    )
    spent = models.DecimalField(
        max_digits=10, decimal_places=2, default=0,
        validators=[MinValueValidator(Decimal('0'))],
    )


class FinanceIncome(models.Model):
    user = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    amount = models.DecimalField(
        max_digits=10, decimal_places=2, default=Decimal('0'),
        validators=[MinValueValidator(Decimal('0'))],
    )
    profit_override = models.DecimalField(
        max_digits=10, decimal_places=2, null=True, blank=True,
        validators=[MinValueValidator(Decimal('0'))],
    )
    loss_override = models.DecimalField(
        max_digits=10, decimal_places=2, null=True, blank=True,
        validators=[MinValueValidator(Decimal('0'))],
    )


class FinanceDebt(models.Model):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    name = models.CharField(max_length=100)
    amount = models.DecimalField(
        max_digits=10, decimal_places=2,
        validators=[MinValueValidator(Decimal('0.01'))],
    )

    class Meta:
        ordering = ['name', 'pk']
        constraints = [
            models.CheckConstraint(condition=models.Q(amount__gt=0), name='finance_debt_positive'),
        ]


class FinanceExpense(models.Model):
    class Source(models.TextChoices):
        CREDIT = 'credit', 'Credit card'
        DEBIT = 'debit', 'Debit card'
        OPAL = 'opal', 'Opal card'

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    source = models.CharField(max_length=6, choices=Source.choices)
    date = models.DateField()
    description = models.CharField(max_length=160)
    amount = models.DecimalField(max_digits=10, decimal_places=2)
    category = models.CharField(max_length=60, blank=True)
    import_key = models.CharField(max_length=72, null=True, editable=False)

    class Meta:
        ordering = ['-date', '-pk']
        indexes = [models.Index(fields=['user', '-date', '-id'], name='finance_user_date_idx')]
        constraints = [
            models.CheckConstraint(condition=~models.Q(amount=0), name='finance_amount_nonzero'),
            models.UniqueConstraint(fields=['user', 'source', 'import_key'], name='finance_import_row_unique'),
        ]
