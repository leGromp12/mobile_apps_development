import React, { useRef, useState } from "react";
import {
  ActivityIndicator,
  Button,
  FlatList,
  Keyboard,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Image } from "expo-image";
import { Provider, useDispatch, useSelector } from "react-redux";
import { createStore } from "redux";
import { NavigationContainer } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";

const Stack = createNativeStackNavigator();
const Tabs = createBottomTabNavigator();

const USER_AGENT = "MTGCatalogLab/1.0";
const API_HEADERS = {
  "User-Agent": USER_AGENT,
  Accept: "application/json",
};
const IMAGE_HEADERS = {
  "User-Agent": USER_AGENT,
  Accept: "image/*",
};

// Redux зберігає обрані картки протягом сеансу.
function reducer(state = { favorites: [] }, action) {
  if (action.type !== "favorites/toggle") return state;

  const card = action.payload;
  const exists = state.favorites.some((item) => item.id === card.id);
  return {
    favorites: exists
      ? state.favorites.filter((item) => item.id !== card.id)
      : [...state.favorites, card],
  };
}

const store = createStore(reducer);

// Деякі картки мають окреме зображення для кожного боку.
function thumbnailUrl(card) {
  const images =
    card.image_uris ??
    card.card_faces?.find((face) => face.image_uris)?.image_uris;
  return images?.small ?? images?.normal;
}

function CardList({ cards, navigation, emptyText, footer }) {
  return (
    <FlatList
      style={{ flex: 1 }}
      data={cards}
      keyExtractor={(card) => card.id}
      keyboardShouldPersistTaps="handled"
      ListEmptyComponent={<Text style={s.note}>{emptyText}</Text>}
      ListFooterComponent={footer}
      renderItem={({ item }) => {
        const uri = thumbnailUrl(item);

        return (
          <Pressable
            style={s.row}
            onPress={() => navigation.navigate("Details", { card: item })}
          >
            {uri ? (
              <Image
                source={{ uri, headers: IMAGE_HEADERS }}
                style={s.thumbnail}
                contentFit="contain"
                recyclingKey={uri}
                accessibilityLabel={item.name}
                onError={(event) =>
                  console.warn("[Фото: список]", item.name, event.error)
                }
              />
            ) : (
              <Text style={s.thumbnail}>Без фото</Text>
            )}

            <View style={{ flex: 1 }}>
              <Text style={s.title}>{item.name}</Text>
              <Text style={s.note}>{item.type_line}</Text>
              <Text style={s.note}>{item.set_name}</Text>
            </View>
          </Pressable>
        );
      }}
    />
  );
}

function SearchScreen({ navigation }) {
  const [query, setQuery] = useState("");
  const [cards, setCards] = useState([]);
  const [nextPage, setNextPage] = useState(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("Введи назву картки.");
  const loading = useRef(false);

  async function load(url, append = false) {
    if (loading.current) return;
    loading.current = true;
    setBusy(true);
    setMessage("");

    if (!append) {
      setCards([]);
      setNextPage(null);
    }

    try {
      const response = await fetch(url, { headers: API_HEADERS });
      const data = await response.json();

      if (response.status === 404 && !append) {
        setMessage("Карток не знайдено. Спробуй іншу назву.");
        return;
      }
      if (!response.ok) {
        throw new Error(data.details || `HTTP ${response.status}`);
      }

      setCards((previous) =>
        append ? [...previous, ...data.data] : data.data,
      );
      setNextPage(data.has_more ? data.next_page : null);
    } catch (error) {
      setMessage(`Не вдалося виконати пошук: ${error.message}`);
    } finally {
      loading.current = false;
      setBusy(false);
    }
  }

  function search() {
    const text = query.trim();
    if (!text) {
      setMessage("Спочатку введи назву картки.");
      return;
    }

    Keyboard.dismiss();
    load(`https://api.scryfall.com/cards/search?q=${encodeURIComponent(text)}`);
  }

  return (
    <View style={s.screen}>
      <TextInput
        style={s.input}
        value={query}
        onChangeText={setQuery}
        placeholder="Назва картки, наприклад Demonic Tutor"
        placeholderTextColor="#64748b"
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="search"
        onSubmitEditing={search}
      />
      <Button title="Шукати" onPress={search} disabled={busy} />
      {!!message && <Text style={s.message}>{message}</Text>}

      <CardList
        cards={cards}
        navigation={navigation}
        emptyText=""
        footer={
          busy ? (
            <ActivityIndicator style={s.loader} />
          ) : nextPage ? (
            <Button
              title="Завантажити ще"
              onPress={() => load(nextPage, true)}
            />
          ) : null
        }
      />
    </View>
  );
}

function FavoritesScreen({ navigation }) {
  const cards = useSelector((state) => state.favorites);
  return (
    <View style={s.screen}>
      <CardList
        cards={cards}
        navigation={navigation}
        emptyText="Тут з’являться картки, які ти додаси до обраного."
      />
    </View>
  );
}

function DetailsScreen({ route }) {
  const { card } = route.params;
  const dispatch = useDispatch();
  const saved = useSelector((state) =>
    state.favorites.some((item) => item.id === card.id),
  );

  // Для двобічної картки показуємо кожен бік.
  // У деяких карток два тексти правил, але одна спільна ілюстрація.
  const faces = card.card_faces?.length ? card.card_faces : [card];

  return (
    <ScrollView style={s.screen} contentContainerStyle={{ paddingBottom: 32 }}>
      <Text style={s.heading}>{card.name}</Text>
      <Text style={s.note}>
        {card.set_name} · {card.rarity}
      </Text>

      <Button
        title={saved ? "Прибрати з обраного" : "Додати до обраного"}
        onPress={() => dispatch({ type: "favorites/toggle", payload: card })}
      />

      {faces.map((face, index) => {
        const images =
          face.image_uris ?? (index === 0 ? card.image_uris : null);
        const uri = images?.normal ?? images?.large ?? images?.small;

        return (
          <View key={`${card.id}-${index}`} style={s.panel}>
            {uri ? (
              <Image
                source={{ uri, headers: IMAGE_HEADERS }}
                style={s.fullImage}
                contentFit="contain"
                accessibilityLabel={face.name}
                onError={(event) =>
                  console.warn("[Фото: деталі]", face.name, event.error)
                }
              />
            ) : null}

            <Text style={s.title}>{face.name}</Text>
            {!!face.mana_cost && <Text>{face.mana_cost}</Text>}
            <Text style={s.note}>{face.type_line}</Text>
            <Text>{face.oracle_text || "Текст правил відсутній."}</Text>
          </View>
        );
      })}
    </ScrollView>
  );
}

function HomeTabs() {
  return (
    <Tabs.Navigator screenOptions={{ headerShown: false }}>
      <Tabs.Screen
        name="Search"
        component={SearchScreen}
        options={{ title: "Пошук" }}
      />
      <Tabs.Screen
        name="Favorites"
        component={FavoritesScreen}
        options={{ title: "Обране" }}
      />
    </Tabs.Navigator>
  );
}

export default function App() {
  return (
    <Provider store={store}>
      <NavigationContainer>
        <Stack.Navigator>
          <Stack.Screen
            name="Home"
            component={HomeTabs}
            options={{ title: "MTG Catalog" }}
          />
          <Stack.Screen
            name="Details"
            component={DetailsScreen}
            options={{ title: "Деталі картки" }}
          />
        </Stack.Navigator>
      </NavigationContainer>
    </Provider>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, padding: 16, backgroundColor: "#eef2f7" },
  input: {
    backgroundColor: "white",
    color: "#15233a",
    padding: 12,
    borderRadius: 8,
    marginBottom: 8,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: "white",
    padding: 10,
    marginTop: 8,
    borderRadius: 10,
  },
  title: { fontSize: 17, fontWeight: "700", color: "#182844" },
  heading: { fontSize: 22, fontWeight: "700", color: "#182844" },
  note: { color: "#475569", marginVertical: 4 },
  message: { marginTop: 10, color: "#334155" },
  thumbnail: { width: 60, height: 84 },
  fullImage: { width: "100%", height: 360 },
  panel: {
    backgroundColor: "white",
    borderRadius: 12,
    padding: 12,
    marginTop: 12,
    gap: 6,
  },
  loader: { margin: 16 },
});
