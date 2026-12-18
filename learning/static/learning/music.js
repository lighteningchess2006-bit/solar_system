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
  const videos = {
    'Amazing Grace': 'Obp-9BEZe1c',
    'A Thousand Years': 'rtOvBOTyX00',
    'All of Me': '450p7goxZqg',
    'Arabesque No. 1': 'cVYH-7QGE-A',
    'Autumn Leaves': 'u37RF5xKNq8',
    'Baby Shark': 'XqZsoesa55w',
    'Bad Guy': 'DyDfgMOUjCI',
    'Believer': '7wtfhZwyrcc',
    'Billie Jean': 'Zi_XLOBDo_Y',
    'Blackbird': 'Man4Xw8Xypo',
    'Blinding Lights': '4NRXx6U8ABQ',
    'Bohemian Rhapsody': 'fJ9rUzIMcZQ',
    'Canon in D': 'NlprozGcs80',
    "Can't Help Falling in Love": 'vGJTaP6anOU',
    'Chopsticks': 'ifSl1QVCASU',
    'Clair de Lune': 'WNcsUNKlAKw',
    'Clocks': 'd020hcWA_Wg',
    'Counting Stars': 'hT_nvWreIhg',
    'Dance Monkey': 'q0hyYWKXF0Q',
    'Dancing Queen': 'xFrGuyw1V8s',
    'Die With a Smile': 'kPa7bsKwL-c',
    'Easy on Me': 'U3ASj1L6_sY',
    'Eine kleine Nachtmusik': 'jLcmwY4hjIw',
    'Espresso': 'eVli-tstM5E',
    'Experience': 'hN_q-_nGv4U',
    'Fade to Black': 'HdWw9SksiwQ',
    'Flowers': 'G7KNmW9a75Y',
    'Fly Me to the Moon': 'ZEcqHA7dbwM',
    'Fur Elise': 'wfF0zHeU3Zs',
    'Golden': 'yebNIHKAC4A',
    'Hallelujah': 'y8AWFf7EAc4',
    'Happy Birthday': 'kt8Mzf7M7Q4',
    'Heart and Soul': 'WmsKqfxTwcE',
    'Hey Jude': 'A_MjCqQoLLA',
    "Hedwig's Theme": 'wtHra9tFISY',
    'Hot Cross Buns': 'ccoM9LGg3H8',
    'Hotel California': '09839DpTctU',
    'Imagine': 'YkgkThdzX-8',
    'Interstellar': 'UDVtMYqUAyw',
    'Jingle Bells': '3PgNPc-iFW8',
    'Let It Be': 'QDYfEBY9NM4',
    'Let It Go': 'L0MK7qz13bU',
    'Love Story': '8xg3vE8Ie_E',
    'Married Life': '2rn-vMbFglI',
    'Mary Had a Little Lamb': 'uYgp3lAfolo',
    'Minuet in G': 'icZob9-1MDw',
    'Moonlight Sonata': '4Tr0otuiQuU',
    'Nocturne in E-flat Major': '9E6b3swbnWg',
    'Nothing Else Matters': 'tAGnKpE4NCI',
    'Nuvole Bianche': '4VR-6AS0-l4',
    'Ode to Joy': 'VBqLrMqvWbg',
    'Perfect': '2Vv-BfVoq4g',
    'Piano Man': 'gxEPV4kolz0',
    'Pirates of the Caribbean': 'BuYf0taXoNw',
    'Riptide': 'uJ_1HMAGb4k',
    'River Flows in You': '7maJOI3QMu0',
    'Rolling in the Deep': 'rYEDA3JcQqw',
    'Seven Nation Army': '0J2QdDbelmY',
    'Shape of You': 'JGwWNGJdvx8',
    'Shallow': 'bo_efYhYU2A',
    'Silent Night': 'gNep23JerIk',
    'Smoke on the Water': 'Q2FzZSBD5LE',
    'Someone Like You': 'hLQl3WQQoQ0',
    'Someone You Loved': 'zABLecsR5UE',
    'Stairway to Heaven': 'QkF3oxziUI4',
    'Star Wars': '_D0ZQPqeJkk',
    'Stay': 'kTJczUoc26U',
    "Sweet Child O' Mine": '1w7OgIMMRc4',
    'Take Five': 'vmDDOFXSgAs',
    'The Entertainer': 'TSoXBkF832I',
    'The Scientist': 'RB-RcX5DS5A',
    'Thinking Out Loud': 'lp-EO5I60KA',
    'Twinkle Twinkle Little Star': 'yCjJyiqpAuU',
    'Viva La Vida': 'dvgZkm1xWPE',
    'We Will Rock You': '-tJYN-eG1zk',
    'Wonderwall': 'bx1Bh8ZvH84',
    'Yellow': 'yKNxeF4KMsY',
    'Yesterday': 'NrgmdOz227I',
    'You Are My Sunshine': '5AtvXdmPe3A',
    'Careless Whisper': 'izGwDsrQ1eQ',
    'Cruel Summer': 'ic8j13piAhQ',
    'Despacito': 'kJQP7kiw5Fk',
    'Faded': '60ItHLz5WEA',
    'Happy Birthday to You': 'kt8Mzf7M7Q4',
    'Last Christmas': 'E8gmARGvPlI',
    'Never Gonna Give You Up': 'dQw4w9WgXcQ',
    'Pink Pony Club': 'GR3Liudev18',
    'Take On Me': 'djV11Xbc914',
    'Creep': 'XFkzRNyygfk',
    'Canon in D Major': 'NlprozGcs80',
    'Memories': 'SlPhMPnQ58k',
    'All I Want for Christmas Is You': 'yXQViqx6GMY',
    'A Million Dreams': 'pSQk-4fddDI',
    'City of Stars': 'GTWqwSNQCcg',
    'Merry-Go-Round of Life': 'HMGetv40FkI',
    'Gymnopedie No. 1': 'S-Xm7s9eGxU',
    'Liebestraum No. 3': 'KpOtuoHL45Y',
  };
  const titles = Object.keys(videos);
  const normalize = value => value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const videoSection = document.querySelector('#song-video');
  const player = videoSection.querySelector('.video-player');
  const watch = videoSection.querySelector('#watch-video');
  const find = videoSection.querySelector('#find-video');
  const titleKey = title => normalize(title).replace(/['’.,]/g, '').replace(/\s+/g, ' ').trim();
  const byTitle = new Map(titles.map(title => [titleKey(title), { title, id: videos[title] }]));
  const validId = id => /^[A-Za-z0-9_-]{11}$/.test(id);
  let previewTitle = '';
  let previewTimer;

  // Local Wikidata song and single titles (P1651, at least five sitelinks).
  // Keep the hand-picked recordings above when multiple videos share a title.
  fetch(videoSection.dataset.catalog)
    .then(response => response.json())
    .then(catalog => {
      for (const [title, id] of Object.entries(catalog)) {
        const key = titleKey(title);
        if (key && !byTitle.has(key) && validId(id)) byTitle.set(key, { title, id });
      }
      if (previewTitle) showVideo(previewTitle);
    })
    .catch(() => { /* The main song list works without the extra catalogue. */ });

  function youtubeId(text) {
    if (!/^(https?:\/\/|(?:www\.)?youtu)/i.test(text)) return;
    try {
      const url = new URL(/^https?:/i.test(text) ? text : 'https://' + text);
      const host = url.hostname.replace(/^(www|m|music)\./, '');
      const [, type, value] = url.pathname.split('/');
      if (host === 'youtu.be') return type;
      if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
        if (type === 'watch') return url.searchParams.get('v');
        if (['embed', 'shorts', 'live'].includes(type)) return value;
      }
    } catch {
      // A partially typed link is not ready to play.
    }
  }

  function showVideo(title) {
    clearTimeout(previewTimer);
    previewTitle = title;
    const linkId = youtubeId(title);
    const isLink = validId(linkId);
    const id = isLink ? linkId : byTitle.get(titleKey(title))?.id;
    videoSection.hidden = !title;
    document.querySelector('#video-jump').hidden = !id;
    videoSection.querySelector('#video-title').textContent = isLink ? 'YouTube video' : title;
    videoSection.querySelector('#video-help').hidden = Boolean(id);
    find.hidden = isLink;
    find.href = 'https://www.youtube.com/results?search_query=' + encodeURIComponent(title);
    watch.hidden = !id;
    if (!id) {
      player.replaceChildren();
      return;
    }
    watch.href = 'https://www.youtube.com/watch?v=' + id;
    const src = 'https://www.youtube-nocookie.com/embed/' + id;
    if (player.firstElementChild?.src === src) return;
    const frame = document.createElement('iframe');
    frame.title = isLink ? 'YouTube video' : 'Listen to ' + title + ' on YouTube';
    frame.referrerPolicy = 'strict-origin-when-cross-origin';
    frame.allow = 'encrypted-media; picture-in-picture';
    frame.allowFullscreen = true;
    frame.src = src;
    player.replaceChildren(frame);
  }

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
      if (item.song) {
        const replay = document.createElement('button');
        replay.textContent = label;
        replay.setAttribute('aria-label', 'Show video for ' + label);
        replay.onclick = () => {
          showVideo(item.song);
          videoSection.scrollIntoView({ block: 'nearest' });
        };
        row.append(replay);
      } else {
        row.textContent = label;
      }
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
    const text = song.value.trim();
    const query = titleKey(text);
    const catalog = new Set([...entries.map(item => item.song), ...titles]);
    const results = query ? [...catalog]
      .filter(title => titleKey(title).includes(query))
      .sort((a, b) => titleKey(a).indexOf(query) - titleKey(b).indexOf(query))
      .slice(0, 6) : [];
    if (query.length >= 4 && results.length < 6) {
      for (const [key, { title }] of byTitle) {
        if (key.startsWith(query) && !results.includes(title)) results.push(title);
        if (results.length === 6) break;
      }
    }
    if (!text || byTitle.has(query) || validId(youtubeId(text))) {
      showVideo(text);
    } else {
      // Wait for a pause before previewing an unfinished title.
      showVideo('');
      previewTimer = setTimeout(() => {
        const prefix = query.length >= 3 && results.length && titleKey(results[0]).startsWith(query);
        showVideo(prefix && !byTitle.has(query) ? results[0] : text);
      }, 350);
    }
    matches.hidden = !results.length;
    matches.replaceChildren(...results.map(title => {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = title;
      button.onclick = () => {
        song.value = title;
        showVideo(title);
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
    if (item.song) showVideo(item.song);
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
