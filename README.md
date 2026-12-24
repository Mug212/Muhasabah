# Muhasabah

A private, offline-first app for daily spiritual self-accountability. Track prayers, adhkar and Quran reading, note slip-ups gently, and see your week, month or year in reports you can save as a PDF. Everything stays on your phone.

## Features

- **Daily check-in:** prayers, adhkar counters and good deeds in a few taps
- **Prayer times** for your location, with a next-prayer card and reminders
- **Qada tracker** for missed prayers
- **Quran reader** with reading progress and reports
- **Reflections:** a private journal
- **Reports:** day, week, month and year summaries with a heatmap, exported as PDF or a share card
- **Privacy:** PIN or fingerprint lock, a discreet mode, and no account or server. Data lives in SQLite on the device, with backup and restore.
- **7 languages:** English, Urdu, Hindi, Arabic, Bengali, Indonesian and Turkish
- **In-app updates:** the app checks for new builds and shows what changed

## Built with

Expo (React Native) and TypeScript, expo-sqlite for local storage, Zustand for state, react-native-svg for charts, adhan for prayer times, expo-local-authentication, expo-notifications and expo-print.

## Run it locally

You need [Node.js](https://nodejs.org) 18 or newer and the Expo Go app on your phone.

```sh
git clone https://github.com/Mug212/Muhasabah.git
cd Muhasabah
npm install
npx expo start
```

Scan the QR code with Expo Go.

## Design notes

Soft colours only (sage, sand, indigo), never red. Slip-ups are called "Awareness", and the recovery action is always one tap away.
