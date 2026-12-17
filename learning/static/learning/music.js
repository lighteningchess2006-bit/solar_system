(() => {
  const panel = document.querySelector('#repertoire');
  const form = panel.querySelector('form');
  const instrument = form.querySelector('#instrument');
  const song = form.querySelector('#song');
  const matches = form.querySelector('#matches');
  const status = panel.querySelector('[role=status]');
  const key = 'study-music-v1-' + panel.dataset.owner;
  const instruments = ['Piano', 'Guitar', 'Violin', 'Drums', 'Bass', 'Cello', 'Flute',
    'Clarinet', 'Trumpet', 'Saxophone', 'Ukulele', 'Keyboard', 'Voice', 'Viola', 'Recorder'];
  const titles = [
    'Amazing Grace', 'A Thousand Years', 'All of Me', 'Arabesque No. 1', 'Autumn Leaves',
    'Baby Shark', 'Bad Guy', 'Believer', 'Billie Jean', 'Blackbird', 'Blinding Lights',
    'Bohemian Rhapsody', 'Canon in D', "Can't Help Falling in Love", 'Chopsticks',
    'Clair de Lune', 'Clocks', 'Counting Stars', 'Dance Monkey', 'Dancing Queen',
    'Die With a Smile', 'Easy on Me', 'Eine kleine Nachtmusik', 'Espresso', 'Experience',
    'Fade to Black', 'Flowers', 'Fly Me to the Moon', 'Fur Elise', 'Golden', 'Hallelujah',
    'Happy Birthday', 'Heart and Soul', 'Hey Jude', 'Hedwig\'s Theme', 'Hot Cross Buns',
    'Hotel California', 'Imagine', 'Interstellar', 'Jingle Bells', 'Let It Be', 'Let It Go',
    'Love Story', 'Married Life', 'Mary Had a Little Lamb', 'Minuet in G', 'Moonlight Sonata',
    'Nocturne in E-flat Major', 'Nothing Else Matters', 'Nuvole Bianche', 'Ode to Joy',
    'Perfect', 'Piano Man', 'Pirates of the Caribbean', 'Riptide', 'River Flows in You',
    'Rolling in the Deep', 'Seven Nation Army', 'Shape of You', 'Shallow', 'Silent Night',
    'Smoke on the Water', 'Someone Like You', 'Someone You Loved', 'Stairway to Heaven',
    'Star Wars', 'Stay', 'Sweet Child O\' Mine', 'Take Five', 'The Entertainer',
    'The Scientist', 'Thinking Out Loud', 'Twinkle Twinkle Little Star', 'Viva La Vida',
    'We Will Rock You', 'Wonderwall', 'Yellow', 'Yesterday', 'You Are My Sunshine'
  ];
  const normalize = value => value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  let entries = [];
  const warning = 'Storage unavailable. Changes will last only until you leave this page.';
  try {
    entries = JSON.parse(localStorage.getItem(key) || '[]');
  } catch {
    status.textContent = warning;
  }

  function render() {
    const choices = new Set([...entries.map(item => item.instrument), ...instruments]);
    form.querySelector('datalist').replaceChildren(...Array.from(choices, name => new Option(name, name)));
    panel.querySelector('ul').replaceChildren(...entries.map((item, index) => {
      const row = document.createElement('li');
      const label = [item.instrument, item.song].filter(Boolean).join(' \u2014 ');
      row.textContent = label;
      const remove = document.createElement('button');
      remove.textContent = 'Remove';
      remove.setAttribute('aria-label', 'Remove ' + label);
      remove.onclick = () => {
        entries.splice(index, 1);
        save('Removed ' + label);
      };
      row.append(remove);
      return row;
    }));
  }

  function save(message) {
    try {
      localStorage.setItem(key, JSON.stringify(entries));
      status.textContent = message;
    } catch {
      status.textContent = warning;
    }
    render();
  }

  song.oninput = () => {
    const query = normalize(song.value.trim());
    const catalog = new Set([...entries.map(item => item.song), ...titles]);
    const results = query ? [...catalog]
      .filter(title => normalize(title).includes(query))
      .sort((a, b) => normalize(a).indexOf(query) - normalize(b).indexOf(query))
      .slice(0, 6) : [];
    matches.hidden = !results.length;
    matches.replaceChildren(...results.map(title => {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = title;
      button.onclick = () => {
        song.value = title;
        matches.hidden = true;
        song.focus();
      };
      return button;
    }));
  };
  const search = song.parentElement;
  search.onkeydown = event => {
    if (event.key === 'Escape') {
      matches.hidden = true;
      song.focus();
    } else if (!matches.hidden && ['ArrowDown', 'ArrowUp'].includes(event.key)) {
      event.preventDefault();
      const options = [song, ...matches.children];
      const next = options.indexOf(event.target) + (event.key === 'ArrowDown' ? 1 : -1);
      options[(next + options.length) % options.length].focus();
    }
  };
  document.addEventListener('pointerdown', event => {
    if (!search.contains(event.target)) matches.hidden = true;
  });
  document.addEventListener('focusin', event => {
    if (!search.contains(event.target)) matches.hidden = true;
  });

  form.onsubmit = event => {
    event.preventDefault();
    const item = { instrument: instrument.value.trim(), song: song.value.trim() };
    const same = entry => normalize(entry.instrument) === normalize(item.instrument);
    if (entries.some(entry => same(entry) && (!item.song || normalize(entry.song) === normalize(item.song)))) {
      status.textContent = 'Already on your list.';
      return;
    }
    entries = entries.filter(entry => !same(entry) || entry.song);
    entries.push(item);
    save('Saved in this browser.');
    song.value = '';
    matches.hidden = true;
    song.focus();
  };
  render();
})();
