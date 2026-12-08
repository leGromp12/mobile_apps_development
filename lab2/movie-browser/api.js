const key = process.env.EXPO_PUBLIC_OMDB_API_KEY;

async function request(params) {
  if (!key) throw new Error('Додай EXPO_PUBLIC_OMDB_API_KEY у файл .env.local.');
  const query = Object.entries({ ...params, apikey: key })
    .map(([name, value]) => name + '=' + encodeURIComponent(value)).join('&');
  const response = await fetch('https://www.omdbapi.com/?' + query);
  const data = await response.json();
  if (data.Response === 'False') throw new Error(data.Error || 'Помилка OMDb.');
  if (!response.ok) throw new Error('Помилка HTTP: ' + response.status);
  return data;
}

export const searchMovies = (title, page) => request({ s: title, type: 'movie', page });
export const getMovie = (id) => request({ i: id, plot: 'full' });
