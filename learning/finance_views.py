from decimal import Decimal

from django.contrib import messages
from django.contrib.auth import get_user_model
from django.contrib.auth.decorators import login_required
from django.core.paginator import Paginator
from django.db import OperationalError, transaction
from django.db.models import Q, Sum
from django.shortcuts import get_object_or_404, redirect, render
from django.utils import timezone
from django.views.decorators.cache import never_cache
from django.views.decorators.debug import sensitive_post_parameters, sensitive_variables
from django.views.decorators.http import require_http_methods, require_POST

from .finance_forms import CashForm, ExpenseForm, ExpenseImportForm
from .models import FinanceCash, FinanceExpense


CENT = Decimal('0.01')


def _summary(spent, refunds):
    spent = spent.quantize(CENT)
    refunds = refunds.quantize(CENT)
    return {'spent': spent, 'refunds': abs(refunds), 'net': spent + refunds}


@transaction.atomic
@sensitive_variables()
def _import_expenses(user, source, fingerprint, rows):
    get_user_model().objects.select_for_update().get(pk=user.pk)
    prefix = f'{fingerprint}:'
    existing = set(FinanceExpense.objects.filter(
        user=user, source=source, import_key__startswith=prefix,
    ).values_list('import_key', flat=True))
    pending = [
        FinanceExpense(user=user, source=source, import_key=f'{prefix}{index}', **row)
        for index, row in enumerate(rows, start=1)
        if f'{prefix}{index}' not in existing
    ]
    FinanceExpense.objects.bulk_create(pending)
    return len(pending)


@never_cache
@login_required
@require_http_methods(['GET', 'POST'])
@sensitive_post_parameters()
@sensitive_variables()
def finance(request):
    action = request.POST.get('action') if request.method == 'POST' else None
    cash = FinanceCash.objects.filter(user=request.user).first() or FinanceCash()
    saved_cash_spent = cash.spent
    cash_form = CashForm(request.POST if action == 'cash' else None, instance=cash)
    manual_form = ExpenseForm(
        request.POST if action == 'add' else None, initial={'date': timezone.localdate()},
    )
    import_form = ExpenseImportForm(
        request.POST if action == 'import' else None,
        request.FILES if action == 'import' else None,
        auto_id='id_import_%s',
    )

    if cash_form.is_valid():
        FinanceCash.objects.update_or_create(user=request.user, defaults=cash_form.cleaned_data)
        messages.success(request, 'Cash amounts saved.')
        return redirect('learning:finance')
    if manual_form.is_valid():
        FinanceExpense.objects.create(user=request.user, **manual_form.cleaned_data)
        messages.success(request, 'Transaction added.')
        return redirect('learning:finance')
    if import_form.is_valid():
        data = import_form.cleaned_data
        try:
            count = _import_expenses(request.user, data['source'], data['fingerprint'], data['rows'])
        except OperationalError:
            import_form.add_error(None, 'The statement could not be saved. Please try again.')
        else:
            skipped = len(data['rows']) - count
            if skipped:
                messages.success(request, f'Imported {count} transactions. Skipped {skipped} already imported.')
            else:
                messages.success(request, f'Imported {count} transactions.')
            return redirect('learning:finance')

    transactions = FinanceExpense.objects.filter(user=request.user)
    zero = Decimal('0')
    totals_by_source = {
        row['source']: row for row in transactions.order_by().values('source').annotate(
            spent=Sum('amount', filter=Q(amount__gt=0), default=zero),
            refunds=Sum('amount', filter=Q(amount__lt=0), default=zero),
        )
    }
    totals = [
        {'label': label, **_summary(
            totals_by_source.get(value, {}).get('spent', zero),
            totals_by_source.get(value, {}).get('refunds', zero),
        )}
        for value, label in FinanceExpense.Source.choices
    ]
    overall = _summary(
        sum((total['spent'] for total in totals), saved_cash_spent),
        -sum((total['refunds'] for total in totals), zero),
    )
    page = Paginator(transactions, 25).get_page(request.GET.get('page'))
    return render(request, 'learning/finance.html', {
        'cash_form': cash_form,
        'manual_form': manual_form,
        'import_form': import_form,
        'transactions': page.object_list,
        'page_obj': page,
        'totals': totals,
        'overall': overall,
    })


@never_cache
@login_required
@require_POST
def remove_expense(request, pk):
    expense = get_object_or_404(FinanceExpense, pk=pk, user=request.user)
    expense.delete()
    messages.success(request, 'Transaction removed.')
    return redirect('learning:finance')
