import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Button, FlatList, Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { getMovie, searchMovies } from './api';

const Stack = createNativeStackNavigator();

function Poster({ url, large = false }) {
  const [failed, setFailed] = useState(false);
  const size = large ? styles.largePoster : styles.poster;
  return url && url !== 'N/A' && !failed
    ? <Image style={size} source={{ uri: url }} onError={() => setFailed(true)} />
    : <View style={[size, styles.placeholder]}><Text>Без постера</Text></View>;
}

function SearchScreen({ navigation }) {
  const [input, setInput] = useState('');
  const [query, setQuery] = useState('');
  const [movies, setMovies] = useState([]);
  const [page, setPage] = useState(0);
  const [total, setTotal] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const revision = useRef(0);
  const pending = useRef(false);

  async function load(title, nextPage) {
    const token = ++revision.current;
    pending.current = true;
    setBusy(true);
    setMessage('');
    if (nextPage === 1) {
      setQuery(title);
      setMovies([]);
      setPage(0);
      setTotal(0);
    }
    try {
      const data = await searchMovies(title, nextPage);
      if (token !== revision.current) return;
      setMovies(previous => {
        const items = nextPage === 1 ? [] : previous;
        return [...new Map([...items, ...data.Search].map(movie => [movie.imdbID, movie])).values()];
      });
      setPage(nextPage);
      setTotal(Number(data.totalResults));
    } catch (error) {
      if (token === revision.current) {
        setMessage(error.message === 'Movie not found!' ? 'Фільмів не знайдено.' : 'Не вдалося завантажити: ' + error.message);
      }
    } finally {
      if (token === revision.current) {
        pending.current = false;
        setBusy(false);
      }
    }
  }

  function submit() {
    const title = input.trim();
    if (title) load(title, 1);
    else if (!pending.current) setMessage('Введи назву фільму.');
  }

  return (
    <View style={styles.screen}>
      <TextInput style={styles.input} value={input} onChangeText={setInput}
        placeholder="Наприклад, Batman" returnKeyType="search" onSubmitEditing={submit} />
      <Button title="Шукати" onPress={submit} />
      <FlatList style={styles.list} data={movies} keyExtractor={item => item.imdbID}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={total > 0 ? <Text>Показано {movies.length} із {total}</Text> : null}
        renderItem={({ item }) => (
          <Pressable style={styles.card} accessibilityRole="button"
            onPress={() => navigation.navigate('Details', { id: item.imdbID })}>
            <Poster url={item.Poster} />
            <View style={styles.metadata}><Text style={styles.title}>{item.Title}</Text><Text>{item.Year}</Text></View>
          </Pressable>
        )}
        ListFooterComponent={
          <View style={styles.footer}>
            {busy && <ActivityIndicator />}
            {!!message && <Text accessibilityLiveRegion="polite">{message}</Text>}
            {!busy && page > 0 && page < Math.min(100, Math.ceil(total / 10)) &&
              <Button title="Завантажити ще" onPress={() => {
                if (!pending.current) load(query, page + 1);
              }} />}
          </View>
        }
      />
    </View>
  );
}

function DetailsScreen({ route }) {
  const { id } = route.params;
  const [movie, setMovie] = useState(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    setMovie(null);
    setError('');
    getMovie(id).then(data => {
      if (active) setMovie(data);
    }).catch(reason => {
      if (active) setError(reason.message);
    });
    return () => { active = false; };
  }, [id, attempt]);

  if (!movie) return <View style={styles.screen}>{error ? <>
    <Text>{error}</Text><Button title="Повторити" onPress={() => setAttempt(attempt + 1)} />
  </> : <ActivityIndicator />}</View>;

  const fields = [['Рік', 'Year'], ['Жанр', 'Genre'], ['Тривалість', 'Runtime'],
    ['Режисер', 'Director'], ['Актори', 'Actors'], ['Рейтинг IMDb', 'imdbRating'], ['Сюжет', 'Plot']];
  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.details}>
      <Poster key={movie.imdbID} url={movie.Poster} large />
      <Text style={styles.title}>{movie.Title}</Text>
      {fields.map(([label, field]) => (
        <Text key={field} style={styles.field}>
          <Text style={styles.label}>{label}: </Text>
          {movie[field] && movie[field] !== 'N/A' ? movie[field] : 'Немає даних'}
        </Text>
      ))}
    </ScrollView>
  );
}

export default function App() {
  return <NavigationContainer>
    <Stack.Navigator>
      <Stack.Screen name="Search" component={SearchScreen} options={{ title: 'Пошук фільмів' }} />
      <Stack.Screen name="Details" component={DetailsScreen} options={{ title: 'Про фільм' }} />
    </Stack.Navigator>
  </NavigationContainer>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, padding: 16, backgroundColor: '#edf2f8' },
  input: { backgroundColor: '#fff', borderRadius: 8, padding: 12, marginBottom: 8, color: '#172033' },
  list: { marginTop: 12 },
  card: { flexDirection: 'row', gap: 12, alignItems: 'center', backgroundColor: '#fff', padding: 10, borderRadius: 10, marginTop: 8 },
  metadata: { flex: 1 },
  poster: { width: 76, height: 112, borderRadius: 6 },
  largePoster: { width: 180, height: 265, borderRadius: 8, alignSelf: 'center' },
  placeholder: { alignItems: 'center', justifyContent: 'center', backgroundColor: '#d8e0ec' },
  title: { fontSize: 20, fontWeight: '700', color: '#172033' },
  details: { gap: 12, paddingBottom: 36 },
  field: { fontSize: 16, lineHeight: 24 },
  label: { fontWeight: '700' },
  footer: { gap: 8, paddingVertical: 12 },
});
