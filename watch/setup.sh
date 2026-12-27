#!/usr/bin/env bash
# Puts the watch's helper in your own Google Cloud project, and prints the address Ascend asks for.
# It asks for the Google address you sign in to Ascend with, for the key you created at Garmin and, if you want your plan
# on the watch too, for the id of one Google calendar. Run it again to change any of them; Enter keeps what is there.
set -euo pipefail
cd "$(dirname "$0")"

P=$(gcloud config get-value project 2>/dev/null || true)
if [ -z "$P" ] || [ "$P" = "(unset)" ]; then echo "Choose the project it should run in first:  gcloud config set project YOUR_PROJECT"; exit 1; fi
REGION=${REGION:-europe-west1}
FB=${PROJECT:-$(sed -n "s/.*projectId['\"]*: *['\"]\([^'\"]*\)['\"].*/\1/p" ../firebase-config.js)}
if [ -z "$FB" ]; then echo "No projectId was found in ../firebase-config.js. Run it as  PROJECT=your-firebase-project bash setup.sh"; exit 1; fi
SA="ascend-watch@$P.iam.gserviceaccount.com"

echo "It will run in the project $P, region $REGION, for one person who signs in to $FB."
gcloud services enable run.googleapis.com secretmanager.googleapis.com cloudbuild.googleapis.com artifactregistry.googleapis.com calendar-json.googleapis.com
again=""; if gcloud run services describe ascend-watch --region="$REGION" >/dev/null 2>&1; then again=yes; fi
stored=""; if gcloud secrets describe garmin-key >/dev/null 2>&1; then stored=yes; fi

echo
read -rp "The Google address you sign in to Ascend with${again:+ (Enter keeps it)}: " OWNER
if [ -z "$OWNER" ] && [ -z "$again" ]; then echo "It is needed."; exit 1; fi
read -rsp "The Garmin key, it does not show while you paste it${stored:+ (Enter keeps the one that is there)}: " KEY; echo
if [ -z "$KEY" ] && [ -z "$stored" ]; then echo "It is needed."; exit 1; fi

# an account of its own, which may read this one secret and nothing else in the project
gcloud iam service-accounts describe "$SA" >/dev/null 2>&1 || gcloud iam service-accounts create ascend-watch --display-name="Ascend watch"
if [ -n "$KEY" ]; then
  if [ -n "$stored" ]
  then printf %s "$KEY" | gcloud secrets versions add garmin-key --data-file=-
  else printf %s "$KEY" | gcloud secrets create garmin-key --replication-policy=automatic --data-file=-
  fi
fi
unset KEY
# a new account takes a moment to be known everywhere
for i in 1 2 3 4 5 6; do
  gcloud secrets add-iam-policy-binding garmin-key --member="serviceAccount:$SA" --role=roles/secretmanager.secretAccessor >/dev/null && break
  if [ "$i" = 6 ]; then exit 1; fi; sleep 10
done

echo
echo "Your plan on the watch (optional): in Google Calendar on a computer make a calendar for it, share it with"
echo "    $SA"
echo "and the right to make changes to events, then copy its Calendar ID from the same settings page."
read -rp "The Calendar ID (Enter to skip): " CALENDAR

vars="PROJECT=$FB"; if [ -n "$OWNER" ]; then vars="$vars,OWNER=$OWNER"; fi; if [ -n "$CALENDAR" ]; then vars="$vars,CALENDAR=$CALENDAR"; fi
gcloud run deploy ascend-watch --source=. --region="$REGION" --allow-unauthenticated --service-account="$SA" \
  --max-instances=1 --memory=256Mi --set-secrets=GARMIN_KEY=garmin-key:latest --update-env-vars="$vars"

echo
echo "Paste this address in Ascend, under Settings, Watch:"
gcloud run services describe ascend-watch --region="$REGION" --format='value(status.url)'
