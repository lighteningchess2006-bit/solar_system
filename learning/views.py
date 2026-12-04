from django import forms
from django.contrib.auth import login
from django.contrib.auth.forms import UserCreationForm
from django.shortcuts import redirect, render
from django.views.decorators.cache import never_cache
from django.views.decorators.http import require_http_methods

from .basketball_quiz import NBA_QUIZ, new_attempt, read_attempt


QUIZ_COOKIE = 'basketball_quiz_previous'


@require_http_methods(['GET', 'POST'])
def signup(request):
    if request.user.is_authenticated:
        return redirect('learning:home')
    form = UserCreationForm(request.POST if request.method == 'POST' else None)
    if request.method == 'POST' and form.is_valid():
        user = form.save()
        login(request, user)
        return redirect('learning:home')
    return render(request, 'learning/signup.html', {'form': form})

def home(request):
    return render(request, 'learning/home.html')


def science(request):
    return render(request, 'learning/science.html')


def math(request):
    return render(request, 'learning/math.html')


def basketball(request):
    return render(request, 'learning/basketball.html')


@never_cache
@require_http_methods(['GET', 'POST'])
def basketball_quiz(request):
    submitted = request.method == 'POST'
    attempt = request.POST.get('attempt') if submitted else None
    question_names = read_attempt(attempt)
    fresh_round = not question_names
    if fresh_round:
        question_names, attempt = new_attempt(
            request.COOKIES.get(QUIZ_COOKIE), request.GET.get('previous'),
        )

    form = forms.Form(request.POST if submitted and not fresh_round else None)
    for name in question_names:
        question = NBA_QUIZ[name]
        form.fields[name] = forms.ChoiceField(
            label=question.prompt,
            choices=[(option, option) for option in question.options],
            widget=forms.RadioSelect,
        )

    results = None
    if form.is_valid():
        results = [
            (NBA_QUIZ[name], form.cleaned_data[name])
            for name in question_names
        ]
    score = sum(selected == question.answer for question, selected in results) if results else None
    attempt_error = submitted and fresh_round
    response = render(request, 'learning/basketball_quiz.html', {
        'form': form,
        'results': results,
        'score': score,
        'attempt': attempt,
        'attempt_error': attempt_error,
        'question_count': len(question_names),
    }, status=400 if attempt_error else 200)
    if fresh_round:
        response.set_cookie(
            QUIZ_COOKIE,
            attempt,
            max_age=30 * 24 * 60 * 60,
            path=request.path,
            secure=request.is_secure(),
            httponly=True,
            samesite='Lax',
        )
    return response
