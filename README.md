# Medpalscan

Build an elderly-accessible medicine scanner and cabinet app called MedScan with preliminary analysis powered by Anthropic Claude:

1. Elderly-friendly design & accessibility:
- High contrast, clean layout with large touch targets (minimum 48px), clear icons, and a font-size scale toggle (Normal / Large / Extra Large).
- One-tap voice readouts using speech synthesis for medicine details, instructions, and analysis results.
- Prominent emergency helpline alert banner and medical informational disclaimer on every screen.

2. Medicine scanning & identification:
- Camera capture and photo upload flow with guidance to scan prescription labels, boxes, or blister packs.
- Manual text entry search field for medicine name as a fallback whenever the camera scan fails or packaging is unclear.
- Medicine detail result card: Brand & Generic name, dosage strength, what it treats in plain language, prescribing doctor/clinic, dispensed date, expiry status badge (Valid vs. Expired), and usage warnings.

3. Cabinet & cloud history:
- Option for users to enter their email to save and view past scans and cabinet items over cloud storage.
- My Cabinet list showing saved medications with status filters (All, Valid, Expired).

4. Claude-powered symptom checker & preliminary analysis:
- Symptom selection interface with quick-pick chips for common ailments (e.g. cough, phlegm color such as clear/yellow/green, fever, pain) and free-text/voice symptom input.
- Cross-matches entered symptoms against medications currently available in the user's cabinet using Claude.
- Clear medical safeguards: strict warnings that leftover antibiotics must not be consumed without a doctor's direction, non-prescriptive informational language, and emergency clinic guidance.

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://medpalscan.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/d41b46b1-4c23-4bab-b29d-30343e0e3483).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
