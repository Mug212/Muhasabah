# Muhasabah — starter (Expo + TypeScript + SQLite)

## Stack
- Expo (React Native), expo-router
- expo-sqlite (local-first) + Zustand for UI state
- expo-local-authentication (PIN/biometric), expo-notifications (reminders)
- expo-print + expo-sharing (PDF / share cards)
- react-native-svg (heatmap, balance chart), adhan (prayer times), Intl Islamic calendar for Hijri

## Setup
npx create-expo-app muhasabah -t expo-template-blank-typescript
npx expo install expo-sqlite expo-local-authentication expo-notifications expo-print expo-sharing react-native-svg
npm i zustand adhan
# copy db/, lib/, screens/ into the project

## Structure
app/ (routes: index, track/[type], reports, settings)
db/schema.sql, db/index.ts
lib/reportEngine.ts, lib/privacy.ts
screens/Dashboard.tsx
components/ PrayerRow, CounterCard, BalanceBar, Heatmap, DiscreetText

## Wireframes (text)
Home:   greeting + date (Hijri/Greg toggle) | Prayer row (5 chips) | Zikr cards | Sawaab quick-add | Gentle "reflect" card | [Discreet] 
Track:  list of entries + "+" sheet (category, note, istighfar toggle)
Reports: tabs Day/Week/Month/Year -> summary, heatmap, balance bar, goals -> [PDF] [Share card] (toggle: hide Gunah)
Settings: Lock, Discreet mode, Categories, Reminders, Export/Backup

## Tone rules
Soft palette (sage, sand, indigo). Never red. Slip-ups use "Awareness" wording; the recovery action ("Made istighfar") is always one tap away.
