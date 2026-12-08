# Браузер фільмів — лабораторна №2

Скопіюй вміст архіву в наявний проєкт movie-browser (Expo SDK 58), де лежить package.json.
Заміни шаблонний App.js. Створи .env.local за прикладом .env.example та впиши активований ключ OMDb.
Ключ не коміть у Git; EXPO_PUBLIC_ змінні доступні в клієнтському застосунку.

Якщо React Navigation 7 вже встановлена, нічого додатково встановлювати не потрібно.
Якщо її ще немає, виконай у терміналі проєкту:
    npm install @react-navigation/native@7 @react-navigation/native-stack@7
    npx expo install react-native-screens react-native-safe-area-context

Запуск:
    npx expo start --go --clear

На телефоні відкрий Expo Go і відскануй QR-код. Знайди Batman, натисни
«Завантажити ще» і перевір, що в списку понад 10 фільмів. Відкрий один із
результатів другої сторінки та повернись назад: список має зберегтися.

App.js — два екрани і Stack Navigator. api.js — два HTTPS-запити через fetch.
Пакети screens і safe-area-context потрібні React Navigation; код їх напряму не імпортує.
