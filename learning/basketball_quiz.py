from dataclasses import dataclass
from random import sample

from django.core import signing


RULEBOOK = 'https://official.nba.com/'
PLAYERS = RULEBOOK + 'rule-no-3-players-substitutes-and-coaches/'
SCORING = RULEBOOK + 'rule-no-5-scoring-and-timing/'
SHOT_CLOCK = RULEBOOK + 'rule-no-7-24-second-clock/'
BOUNDARIES = RULEBOOK + 'rule-no-8-out-of-bounds-and-throw-in/'
VIOLATIONS = RULEBOOK + 'rule-no-10-violations-and-penalties/'
GOALTENDING = RULEBOOK + 'rule-no-11-basket-interference-goaltending/'
FOULS = RULEBOOK + 'rule-no-12-fouls-and-penalties/'

QUIZ_LENGTH = 6
ATTEMPT_SALT = 'learning.basketball-quiz'


@dataclass(frozen=True)
class Question:
    prompt: str
    options: tuple[str, ...]
    answer: str
    explanation: str
    rule_url: str


NBA_QUIZ = {
    'quarter': Question(
        'How long is an NBA regulation quarter?',
        ('10 minutes', '12 minutes', '15 minutes'), '12 minutes',
        'Four 12-minute quarters make 48 minutes of regulation game time.', SCORING,
    ),
    'overtime': Question(
        'The score is tied after four quarters. How long is the next period?',
        ('3 minutes', '5 minutes', '12 minutes'), '5 minutes',
        'If the teams are tied after regulation, they play a five-minute overtime.', SCORING,
    ),
    'free_throw': Question(
        'How many points is a made free throw worth?',
        ('1 point', '2 points', '3 points'), '1 point',
        'Each free throw that goes in adds one point to the score.', SCORING,
    ),
    'three_pointer': Question(
        'A player shoots from beyond the three-point line without touching it. How many points is a made basket worth?',
        ('1 point', '2 points', '3 points'), '3 points',
        'A made field goal from beyond the arc is worth three when the shooter has not touched the line.', SCORING,
    ),
    'three_point_line': Question(
        'A shooter has one foot on the three-point line at takeoff. How much is the made basket worth?',
        ('1 point', '2 points', '3 points'), '2 points',
        'A foot touching the line puts the shot in two-point territory.', SCORING,
    ),
    'scoring_total': Question(
        'A player makes one three-pointer, one layup and one free throw. How many points did they score?',
        ('5 points', '6 points', '7 points'), '6 points',
        'The three-pointer adds three, the layup adds two and the free throw adds one.', SCORING,
    ),
    'shot_clock': Question(
        'How much time is on the standard NBA shot clock after a change of possession?',
        ('14 seconds', '24 seconds', '30 seconds'), '24 seconds',
        'A change of possession normally gives the new offense a 24-second shot clock.', SHOT_CLOCK,
    ),
    'offensive_rebound': Question(
        'A shot hits the rim and misses. The shooting team grabs the rebound. What does the shot clock reset to?',
        ('8 seconds', '14 seconds', '24 seconds'), '14 seconds',
        'An offensive rebound after a missed shot that hits the rim gives the same team 14 seconds.', SHOT_CLOCK,
    ),
    'shot_release': Question(
        'The shot leaves the player’s hand before the shot clock expires and hits the rim just after. Is the attempt legal under the shot clock rule?',
        ('Yes', 'No, it had to reach the rim before time ran out', 'No, it had to go in'), 'Yes',
        'The release must beat the clock. The ball can hit the rim or go in after the buzzer.', SHOT_CLOCK,
    ),
    'backcourt': Question(
        'How long does a team normally have to advance the ball from its backcourt to its frontcourt?',
        ('5 seconds', '8 seconds', '12 seconds'), '8 seconds',
        'The count starts when the team gains continuous possession in its backcourt.', VIOLATIONS,
    ),
    'backcourt_return': Question(
        'A team controls the ball in the frontcourt and passes to its own teammate in the backcourt. No defender touches it. What is the usual call?',
        ('Backcourt violation', 'Offensive foul', 'Legal pass'), 'Backcourt violation',
        'Once a team controls the ball in the frontcourt, it generally cannot send it back and be first to touch it there.', VIOLATIONS,
    ),
    'double_dribble': Question(
        'A player ends their dribble by holding the ball with both hands, then starts bouncing it again without anyone else touching it. What is the violation?',
        ('Traveling', 'Double dribble', 'Goaltending'), 'Double dribble',
        'Holding the ball ends the dribble. Starting a second one without a permitted loss of control is a violation.', VIOLATIONS,
    ),
    'carrying': Question(
        'A player puts a hand under the ball, pauses it and then continues dribbling. What is the violation?',
        ('Carrying', 'Traveling', 'Basket interference'), 'Carrying',
        'A dribbler cannot support the ball from underneath to pause the dribble and then continue it.', VIOLATIONS,
    ),
    'gather': Question(
        'A moving player gathers the ball after dribbling. How many steps are allowed to stop, pass or shoot?',
        ('1 step', '2 steps', '3 steps'), '2 steps',
        'The first step is the next time a foot or both feet touch the floor after the player gains control.', VIOLATIONS,
    ),
    'pivot': Question(
        'A stationary player lifts their pivot foot before releasing the ball to start a dribble. What is the call?',
        ('Legal move', 'Traveling', 'Double dribble'), 'Traveling',
        'To start the dribble, the player must let go of the ball before lifting their established pivot foot.', VIOLATIONS,
    ),
    'offensive_lane': Question(
        'An offensive player stands in the lane without attempting a shot while their team controls the ball in the frontcourt. What is the usual time limit?',
        ('3 seconds', '5 seconds', '8 seconds'), '3 seconds',
        'The offensive three-second rule limits how long a player can stay in the lane while the team controls the ball in the frontcourt.', VIOLATIONS,
    ),
    'defensive_lane': Question(
        'How long can a defender normally stay in the lane without actively guarding an opponent?',
        ('3 seconds', '5 seconds', '8 seconds'), '3 seconds',
        'With the offense controlling the ball in the frontcourt, a defender in the lane must actively guard an opponent or leave the lane within three seconds.', VIOLATIONS,
    ),
    'throw_in': Question(
        'How long does a player have to release the ball after it is at their disposal for a throw-in?',
        ('3 seconds', '5 seconds', '8 seconds'), '5 seconds',
        'Taking longer than five seconds to release a throw-in is a violation.', VIOLATIONS,
    ),
    'boundary': Question(
        'A player dribbling the ball steps on the sideline. What happens?',
        ('Play continues', 'Their team keeps the ball', 'The other team gets the ball'), 'The other team gets the ball',
        'The sideline is out of bounds. Stepping on it while controlling the ball gives the opponents a throw-in.', BOUNDARIES,
    ),
    'players': Question(
        'How many players from one team are normally on the court during play?',
        ('4 players', '5 players', '6 players'), '5 players',
        'Each NBA team plays with five players on the court.', PLAYERS,
    ),
    'foul_out': Question(
        'How many personal fouls normally cause an NBA player to foul out?',
        ('5 fouls', '6 fouls', '7 fouls'), '6 fouls',
        'A player is ordinarily disqualified on their sixth personal foul.', PLAYERS,
    ),
    'shooting_foul': Question(
        'A shooter is fouled on a three-point attempt and misses. How many free throws are normally awarded?',
        ('1 free throw', '2 free throws', '3 free throws'), '3 free throws',
        'For a missed shot with a shooting foul, the usual number of free throws matches the point value of the attempt.', FOULS,
    ),
    'goaltending': Question(
        'A defender touches a shot on its way down while the ball is above rim level and still has a chance of going in. What is the call?',
        ('Legal block', 'Defensive goaltending', 'Traveling'), 'Defensive goaltending',
        'The defense cannot block a descending shot above the rim that still has a chance to score. The shooting team is awarded the points.', GOALTENDING,
    ),
}


def read_attempt(token):
    if not token:
        return []
    try:
        names = signing.loads(token, salt=ATTEMPT_SALT)
    except signing.BadSignature:
        return []

    if (
        isinstance(names, list)
        and len(names) == QUIZ_LENGTH
        and all(isinstance(name, str) and name in NBA_QUIZ for name in names)
        and len(set(names)) == QUIZ_LENGTH
    ):
        return names
    return []


def new_attempt(*previous_tokens):
    previous = {name for token in previous_tokens for name in read_attempt(token)}
    names = sample([name for name in NBA_QUIZ if name not in previous], QUIZ_LENGTH)
    return names, signing.dumps(names, salt=ATTEMPT_SALT)
