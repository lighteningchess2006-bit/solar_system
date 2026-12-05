from urllib.parse import urlencode

from django.contrib.auth import SESSION_KEY, get_user_model
from django.test import Client, SimpleTestCase, TestCase, override_settings
from django.urls import reverse
from django.utils.html import escape

from .basketball_quiz import NBA_QUIZ, QUIZ_LENGTH
from .models import LoginPIN


@override_settings(DEBUG=False, ALLOWED_HOSTS=['testserver'])
class DeployedStaticFilesTests(SimpleTestCase):
    def test_bundled_assets_are_served_without_runserver(self):
        assets = {
            '/static/learning/study.css': 'text/css',
            '/static/explorer/style.css': 'text/css',
            '/static/explorer/app.js': 'text/javascript',
            '/static/explorer/solar-system.html': 'text/html',
        }
        for url, content_type in assets.items():
            with self.subTest(url=url):
                response = self.client.get(url)
                self.assertEqual(response.status_code, 200)
                self.assertTrue(response['Content-Type'].startswith(content_type))
                self.assertTrue(b''.join(response.streaming_content))
                response.close()


from django.contrib.auth import SESSION_KEY, get_user_model
from django.test import Client, TestCase
from django.urls import reverse


class AuthenticationTests(TestCase):
    password = 'Curious-Student-482!'
    pin = '048269'

    def signup(self, **changes):
        data = {
            'username': 'student', 'password1': self.password, 'password2': self.password,
            'pin': self.pin, 'pin_confirmation': self.pin,
        }
        data.update(changes)
        return self.client.post(reverse('learning:signup'), data)

    def test_public_pages_and_account_links(self):
        for name in ['home', 'science', 'signup', 'login']:
            self.assertEqual(self.client.get(reverse('learning:' + name)).status_code, 200)
        self.assertContains(self.client.get(reverse('learning:home')), 'Sign up')

    def test_timetable_form_requires_login(self):
        home_url = reverse('learning:home')
        guest = self.client.get(home_url)
        self.assertContains(guest, 'data-home-calendar')
        self.assertContains(guest, 'Log in to add timetable entries')
        self.assertNotContains(guest, 'data-timetable-form')

        self.client.force_login(get_user_model().objects.create_user(username='planner'))
        self.assertContains(self.client.get(home_url), 'data-timetable-form')

        self.client.post(reverse('learning:logout'))
        self.assertNotContains(self.client.get(home_url), 'data-timetable-form')

    def test_signup_hashes_password_and_pin_and_signs_in(self):
        self.assertRedirects(self.signup(), reverse('learning:home'))
        user = get_user_model().objects.get(username='student')
        self.assertNotEqual(user.password, self.password)
        self.assertTrue(user.check_password(self.password))
        self.assertNotEqual(user.login_pin.pin_hash, self.pin)
        self.assertEqual(LoginPIN.verify(user, self.pin), 'valid')
        self.assertEqual(int(self.client.session[SESSION_KEY]), user.pk)
        self.assertContains(self.client.get(reverse('learning:home')), 'Welcome, student!')

    def test_invalid_signup_does_not_create_user(self):
        for changes, field in [({'password2': 'different'}, 'password2'),
                               ({'password1': '123', 'password2': '123'}, 'password2'),
                               ({'username': ''}, 'username'),
                               ({'pin_confirmation': '999999'}, 'pin_confirmation')]:
            with self.subTest(changes=changes):
                response = self.signup(**changes)
                self.assertEqual(response.status_code, 200)
                self.assertIn(field, response.context['form'].errors)
                self.assertFalse(get_user_model().objects.exists())
        self.assertNotIn(SESSION_KEY, self.client.session)

    def test_duplicate_username_is_rejected(self):
        get_user_model().objects.create_user(username='student', password=self.password)
        response = self.signup()
        self.assertIn('username', response.context['form'].errors)
        self.assertEqual(get_user_model().objects.count(), 1)

    def test_login_and_logout(self):
        self.signup()
        self.client.post(reverse('learning:logout'))
        url = reverse('learning:login')
        pin_url = reverse('learning:login_pin')
        self.assertContains(self.client.get(url), 'autocomplete="current-password"')
        response = self.client.post(url, {'username': 'student', 'password': 'wrong'})
        self.assertTrue(response.context['form'].non_field_errors())
        self.assertNotIn(SESSION_KEY, self.client.session)
        self.assertRedirects(self.client.post(pin_url, {'pin': self.pin}), url)
        self.assertRedirects(self.client.post(url, {'username': 'student', 'password': self.password}), pin_url)
        self.assertNotIn(SESSION_KEY, self.client.session)
        self.assertNotContains(self.client.get(reverse('learning:home')), 'data-timetable-form')
        self.assertContains(self.client.post(pin_url, {'pin': '000000'}), 'That PIN was incorrect.')
        self.assertNotIn(SESSION_KEY, self.client.session)
        self.assertRedirects(self.client.post(pin_url, {'pin': self.pin}), reverse('learning:home'))
        self.assertEqual(self.client.get(reverse('learning:logout')).status_code, 405)
        self.assertIn(SESSION_KEY, self.client.session)
        self.assertRedirects(self.client.post(reverse('learning:logout')), reverse('learning:home'))
        self.assertNotIn(SESSION_KEY, self.client.session)
        self.assertNotContains(self.client.get(reverse('learning:home')), 'Welcome, student!')

    def test_existing_account_can_choose_pin_after_password(self):
        user = get_user_model().objects.create_user(username='student', password=self.password)
        pin_url = reverse('learning:login_pin')
        response = self.client.post(reverse('learning:login'), {
            'username': 'student', 'password': self.password, 'next': 'https://example.com/'})
        self.assertRedirects(response, pin_url)
        self.assertNotIn(SESSION_KEY, self.client.session)
        self.assertContains(self.client.get(pin_url), 'Set up your PIN')
        self.assertRedirects(self.client.post(pin_url, {
            'pin': self.pin, 'pin_confirmation': self.pin,
        }), reverse('learning:home'))
        self.assertEqual(LoginPIN.verify(user, self.pin), 'valid')

    def test_incorrect_pin_limit_survives_new_password_challenge(self):
        self.signup()
        self.client.post(reverse('learning:logout'))
        url = reverse('learning:login')
        pin_url = reverse('learning:login_pin')
        credentials = {'username': 'student', 'password': self.password}
        self.client.post(url, credentials)
        for _ in range(LoginPIN.MAX_FAILURES):
            response = self.client.post(pin_url, {'pin': '000000'})
        self.assertContains(response, 'Too many incorrect PINs')
        self.client.post(url, credentials)
        self.assertContains(self.client.post(pin_url, {'pin': self.pin}), 'Too many incorrect PINs')
        self.assertNotIn(SESSION_KEY, self.client.session)

    def test_auth_posts_require_csrf(self):
        client = Client(enforce_csrf_checks=True)
        for name in ['signup', 'login', 'login_pin', 'logout']:
            self.assertEqual(client.post(reverse('learning:' + name), {}).status_code, 403)


class BasketballQuizTests(SimpleTestCase):
    def setUp(self):
        self.url = reverse('learning:basketball_quiz')

    def answers_for(self, quiz):
        return {
            'attempt': quiz.context['attempt'],
            **{name: NBA_QUIZ[name].answer for name in quiz.context['form'].fields},
        }

    def test_perfect_score_can_be_followed_by_different_questions(self):
        first = self.client.get(self.url)
        first_questions = set(first.context['form'].fields)
        self.assertEqual(len(first_questions), QUIZ_LENGTH)
        self.assertIn('no-store', first['Cache-Control'])

        result = self.client.post(self.url, self.answers_for(first))
        self.assertEqual(result.context['score'], QUIZ_LENGTH)
        self.assertContains(result, 'Perfect score!')
        self.assertContains(result, 'Try a new set of questions')

        retry = self.url + '?' + urlencode({'previous': first.context['attempt']})
        second = self.client.get(retry)
        second_questions = set(second.context['form'].fields)
        self.assertEqual(len(second_questions), QUIZ_LENGTH)
        self.assertTrue(first_questions.isdisjoint(second_questions))

    def test_an_earlier_tab_is_graded_against_its_own_questions(self):
        earlier = self.client.get(self.url)
        earlier_answers = self.answers_for(earlier)
        self.client.get(self.url)

        response = self.client.post(self.url, earlier_answers)
        self.assertEqual(response.context['score'], QUIZ_LENGTH)
        first_question = NBA_QUIZ[next(iter(earlier.context['form'].fields))]
        self.assertContains(response, escape(first_question.explanation))

    def test_missing_answer_preserves_the_attempt(self):
        quiz = self.client.get(self.url)
        incomplete = self.answers_for(quiz)
        question = next(iter(quiz.context['form'].fields))
        del incomplete[question]

        response = self.client.post(self.url, incomplete)
        self.assertIn(question, response.context['form'].errors)
        self.assertEqual(list(response.context['form'].fields), list(quiz.context['form'].fields))
        self.assertEqual(response.context['attempt'], quiz.context['attempt'])

    def test_tampered_attempt_is_rejected(self):
        quiz = self.client.get(self.url)
        answers = self.answers_for(quiz)
        answers['attempt'] += 'invalid'
        response = self.client.post(self.url, answers)
        self.assertEqual(response.status_code, 400)
        self.assertIsNone(response.context['score'])
