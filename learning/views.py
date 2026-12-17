from django import forms
from django.contrib.auth import get_user_model, load_backend, login
from django.contrib.auth.views import LoginView
from django.db import transaction
from django.shortcuts import redirect, render
from django.utils import timezone
from django.utils.crypto import constant_time_compare
from django.views.decorators.cache import never_cache
from django.views.decorators.debug import sensitive_post_parameters
from django.views.decorators.http import require_http_methods

from .basketball_quiz import NBA_QUIZ, new_attempt, read_attempt
from .forms import PINSetupForm, PINVerificationForm, StudentSignupForm
from .models import LoginPIN


QUIZ_COOKIE = 'basketball_quiz_previous'
PIN_CHALLENGE = 'login_pin_challenge'
PIN_CHALLENGE_SECONDS = 10 * 60


@sensitive_post_parameters()
@require_http_methods(['GET', 'POST'])
def signup(request):
    if request.user.is_authenticated:
        return redirect('learning:home')
    form = StudentSignupForm(request.POST if request.method == 'POST' else None)
    if request.method == 'POST' and form.is_valid():
        with transaction.atomic():
            user = form.save()
            login_pin = LoginPIN(user=user)
            login_pin.set_pin(form.cleaned_data['pin'])
            login_pin.save()
        login(request, user)
        request.session.pop(PIN_CHALLENGE, None)
        return redirect('learning:home')
    return render(request, 'learning/signup.html', {'form': form})

class StudentLoginView(LoginView):
    template_name = 'learning/login.html'
    redirect_authenticated_user = True

    def get(self, request, *args, **kwargs):
        request.session.pop(PIN_CHALLENGE, None)
        return super().get(request, *args, **kwargs)

    def form_valid(self, form):
        user = form.get_user()
        self.request.session.cycle_key()
        self.request.session[PIN_CHALLENGE] = {
            'user_id': user.pk,
            'backend': user.backend,
            'auth_hash': user.get_session_auth_hash(),
            'expires': int(timezone.now().timestamp()) + PIN_CHALLENGE_SECONDS,
            'next': self.get_success_url(),
        }
        return redirect('learning:login_pin')


@never_cache
@sensitive_post_parameters()
@require_http_methods(['GET', 'POST'])
def login_pin(request):
    if request.user.is_authenticated:
        return redirect('learning:home')

    challenge = request.session.get(PIN_CHALLENGE)
    if not challenge or timezone.now().timestamp() >= challenge['expires']:
        request.session.pop(PIN_CHALLENGE, None)
        return redirect('learning:login')

    user = load_backend(challenge['backend']).get_user(challenge['user_id'])
    if user is None or not constant_time_compare(user.get_session_auth_hash(), challenge['auth_hash']):
        request.session.pop(PIN_CHALLENGE, None)
        return redirect('learning:login')

    setting_up = not LoginPIN.objects.filter(user=user).exists()
    form_class = PINSetupForm if setting_up else PINVerificationForm
    form = form_class(request.POST if request.method == 'POST' else None)
    if form.is_valid():
        pin = form.cleaned_data['pin']
        if setting_up:
            with transaction.atomic():
                locked_user = get_user_model().objects.select_for_update().filter(pk=user.pk, is_active=True).first()
                if locked_user is None or not constant_time_compare(locked_user.get_session_auth_hash(), challenge['auth_hash']):
                    request.session.pop(PIN_CHALLENGE, None)
                    return redirect('learning:login')
                if LoginPIN.objects.filter(user=user).exists():
                    return redirect('learning:login_pin')
                record = LoginPIN(user=user)
                record.set_pin(pin)
                record.save()
            result = 'valid'
        else:
            result = LoginPIN.verify(user, pin)

        if result == 'valid':
            login(request, user, backend=challenge['backend'])
            request.session.pop(PIN_CHALLENGE, None)
            return redirect(challenge['next'])
        if result == 'locked':
            form.add_error('pin', 'Too many incorrect PINs. Wait 15 minutes before trying again.')
        else:
            form.add_error('pin', 'That PIN was incorrect.')

    return render(request, 'learning/login_pin.html', {'form': form, 'setting_up': setting_up})


def home(request):
    return render(request, 'learning/home.html')


def science(request):
    return render(request, 'learning/science.html')


def music(request):
    return render(request, 'learning/music.html')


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
