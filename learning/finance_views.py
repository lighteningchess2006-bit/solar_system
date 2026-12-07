from decimal import Decimal

from django.contrib import messages
from django.contrib.auth.decorators import login_required
from django.core.paginator import Paginator
from django.db.models import Q, Sum
from django.http import Http404
from django.shortcuts import get_object_or_404, redirect, render
from django.urls import reverse
from django.utils import timezone
from django.views.decorators.cache import never_cache
from django.views.decorators.debug import sensitive_post_parameters, sensitive_variables
from django.views.decorators.http import require_http_methods, require_POST

from .finance_forms import CashForm, DebtForm, ExpenseForm, IncomeForm
from .models import FinanceCash, FinanceDebt, FinanceExpense, FinanceIncome


CENT = Decimal('0.01')


def _summary(spent, refunds):
    spent = spent.quantize(CENT)
    refunds = refunds.quantize(CENT)
    return {'spent': spent, 'refunds': abs(refunds), 'net': spent + refunds}


@never_cache
@login_required
@require_http_methods(['GET', 'POST'])
@sensitive_post_parameters()
@sensitive_variables()
def finance(request):
    action = request.POST.get('action') if request.method == 'POST' else None
    debts = FinanceDebt.objects.filter(user=request.user)
    debt_id = request.GET.get('edit_debt') if request.method == 'GET' else None
    if action in ('save_debt', 'remove_debt'):
        debt_id = request.POST.get('debt_id')
    edited_debt = None
    if debt_id or action == 'remove_debt':
        try:
            debt_pk = int(debt_id)
        except (TypeError, ValueError):
            raise Http404 from None
        edited_debt = get_object_or_404(debts, pk=debt_pk)
    if action == 'remove_debt':
        edited_debt.delete()
        messages.success(request, 'Debt removed.')
        return redirect(reverse('learning:finance', fragment='debts-heading'))

    debt_form = DebtForm(
        request.POST if action == 'save_debt' else None, instance=edited_debt, auto_id='id_debt_%s',
    )
    if debt_form.is_valid():
        if edited_debt is None:
            FinanceDebt.objects.create(user=request.user, **debt_form.cleaned_data)
        elif not debts.filter(pk=edited_debt.pk).update(**debt_form.cleaned_data):
            raise Http404
        messages.success(request, 'Amount owed saved.')
        return redirect(reverse('learning:finance', fragment='debts-heading'))

    cash = FinanceCash.objects.filter(user=request.user).first() or FinanceCash()
    saved_cash_spent = cash.spent
    cash_form = CashForm(request.POST if action == 'cash' else None, instance=cash)
    manual_form = ExpenseForm(
        request.POST if action == 'add' else None, initial={'date': timezone.localdate()},
    )
    income = FinanceIncome.objects.filter(user=request.user).first() or FinanceIncome()
    income_values = {metric: getattr(income, metric) for metric, _ in IncomeForm.METRICS}
    edit_metric = request.GET.get('edit')
    if edit_metric not in income_values:
        edit_metric = 'amount'
    income_form = IncomeForm(
        request.POST if action == 'income' else None, auto_id='id_income_%s',
        initial={'metric': edit_metric, 'amount': income_values[edit_metric]},
    )

    if cash_form.is_valid():
        FinanceCash.objects.update_or_create(user=request.user, defaults=cash_form.cleaned_data)
        messages.success(request, 'Cash amounts saved.')
        return redirect('learning:finance')
    if manual_form.is_valid():
        FinanceExpense.objects.create(user=request.user, **manual_form.cleaned_data)
        messages.success(request, 'Transaction added.')
        return redirect('learning:finance')
    if income_form.is_valid():
        metric = income_form.cleaned_data['metric']
        amount = income_form.cleaned_data['amount']
        FinanceIncome.objects.update_or_create(user=request.user, defaults={metric: amount})
        messages.success(request, 'Amount saved.' if amount is not None else 'Calculated amount restored.')
        if not request.POST.get('metric'):
            return redirect('learning:finance')
        return redirect(reverse('learning:finance', query={'edit': metric}, fragment='income-heading'))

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
    balance = income.amount - overall['net']
    debts = list(debts)
    page = Paginator(transactions, 25).get_page(request.GET.get('page'))
    return render(request, 'learning/finance.html', {
        'cash_form': cash_form,
        'manual_form': manual_form,
        'income_form': income_form,
        'income_values': income_values,
        'income': income.amount,
        'profit': income.profit_override if income.profit_override is not None else max(zero, balance),
        'loss': income.loss_override if income.loss_override is not None else max(zero, -balance),
        'debts': debts,
        'debt_total': sum((debt.amount for debt in debts), zero),
        'debt_form': debt_form,
        'edited_debt': edited_debt,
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
