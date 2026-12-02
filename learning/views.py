from django import forms
from django.contrib.auth import login
from django.contrib.auth.forms import UserCreationForm
from django.shortcuts import redirect, render
from django.views.decorators.http import require_http_methods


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


def basketball(request):
    return render(request, 'learning/basketball.html')


NBA_QUIZ = {
    'quarter': ('How long is an NBA regulation quarter?', ('10 minutes', '12 minutes', '15 minutes'), '12 minutes'),
    'shot_clock': ('How long is the standard NBA shot clock?', ('14 seconds', '30 seconds', '24 seconds'), '24 seconds'),
    'free_throw': ('How many points is a made free throw worth?', ('1 point', '2 points', '3 points'), '1 point'),
    'backcourt': ('How long does a team normally have to get the ball out of its backcourt?', ('5 seconds', '8 seconds', '12 seconds'), '8 seconds'),
}


@require_http_methods(['GET', 'POST'])
def basketball_quiz(request):
    form = forms.Form(request.POST if request.method == 'POST' else None)
    for name, (question, options, _) in NBA_QUIZ.items():
        form.fields[name] = forms.ChoiceField(
            label=question,
            choices=[(option, option) for option in options],
            widget=forms.RadioSelect,
        )

    results = None
    if form.is_valid():
        results = [
            (question, form.cleaned_data[name], answer)
            for name, (question, _, answer) in NBA_QUIZ.items()
        ]
    score = sum(selected == answer for _, selected, answer in results) if results else None
    return render(request, 'learning/basketball_quiz.html', {
        'form': form, 'results': results, 'score': score,
    })
