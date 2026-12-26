const $ = id => document.getElementById(id);
const audio = $('audio'), progress = $('progress');
const AUDIUS = 'https://api.audius.co/v1/tracks';
const APP = 'MyMusicPlayer';
const COVER = 'https://images.unsplash.com/photo-1470225620780-dba8ba36b745?w=500';
let songs = [], index = 0, latest = 0;

const format = s => Number.isFinite(s)
  ? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}` : '0:00';

function renderList() {
  $('playlist').replaceChildren(...songs.map((song, i) => {
    const li = document.createElement('li');
    const btn = document.createElement('button');
    btn.textContent = `${song.title} (${format(song.length)})`;
    btn.onclick = () => { load(i); play(); };
    li.className = i === index ? 'active' : '';
    li.append(btn);
    return li;
  }));
}

function load(i) {
  if (!songs.length) return;
  index = (i + songs.length) % songs.length;
  const song = songs[index];
  audio.src = song.src;
  $('title').textContent = song.title;
  $('artist').textContent = song.artist;
  $('cover').src = song.cover;
  $('current-time').textContent = '0:00';
  $('duration').textContent = format(song.length);
  progress.value = 0;
  renderList();
}

function play() {
  audio.play().catch(err => {
    if (err.name !== 'AbortError') $('status').textContent = 'Play nahi hua: ' + err.message;
  });
}

async function getJSON(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error('Server error ' + res.status);
  return res.json();
}

async function search(term) {
  const request = ++latest;
  $('status').textContent = 'Searching...';
  const q = encodeURIComponent(term);
  const [apple, audius] = await Promise.allSettled([
    getJSON(`https://itunes.apple.com/search?term=${q}&media=music&entity=song&country=IN&limit=10`),
    getJSON(`${AUDIUS}/search?query=${q}&app_name=${APP}`)
  ]);
  if (request !== latest) return;

  const previews = apple.status !== 'fulfilled' ? [] : apple.value.results
    .filter(r => r.previewUrl)
    .map(r => ({
      title: `${r.trackName} [Preview, Apple]`,
      artist: r.artistName,
      length: 60,
      src: r.previewUrl,
      cover: r.artworkUrl100.replace('100x100', '600x600')
    }));

  const full = audius.status !== 'fulfilled' ? [] : audius.value.data
    .filter(t => t.is_streamable !== false && !t.is_stream_gated)
    .map(t => ({
      title: `${t.title} [Full, Audius]`,
      artist: t.user.name,
      length: t.duration,
      src: `${AUDIUS}/${t.id}/stream?app_name=${APP}`,
      cover: t.artwork?.['480x480'] || COVER
    }));

  const found = [...previews, ...full];
  if (!found.length) {
    $('status').textContent = 'Koi gaana nahi mila, ya internet/server problem hai.';
    return;
  }
  songs = found;
  $('status').textContent = '';
  load(0);
}

$('search').onsubmit = e => { e.preventDefault(); search($('query').value.trim()); };
$('play').onclick = () => { if (songs.length) audio.paused ? play() : audio.pause(); };
$('next').onclick = () => { load(index + 1); play(); };
$('prev').onclick = () => { load(index - 1); play(); };
audio.onplay = () => $('play').textContent = '⏸';
audio.onpause = () => $('play').textContent = '▶';
audio.onended = () => { load(index + 1); play(); };
audio.ondurationchange = () => {
  if (Number.isFinite(audio.duration)) $('duration').textContent = format(audio.duration);
};
audio.ontimeupdate = () => {
  $('current-time').textContent = format(audio.currentTime);
  if (audio.duration) progress.value = audio.currentTime / audio.duration * 100;
};
progress.oninput = () => {
  if (audio.duration) audio.currentTime = progress.value / 100 * audio.duration;
};
$('volume').oninput = e => audio.volume = e.target.value;
audio.volume = $('volume').value;

search('Arijit Singh');