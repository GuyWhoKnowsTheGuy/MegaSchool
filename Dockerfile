FROM node:26-alpine
WORKDIR /app
COPY chief.mjs chief.test.mjs chief-fixture.mjs ps0.mjs ps0-high.mjs population.mjs inner-voice.mjs school-mind.mjs school-mind.test.mjs broadcast.mjs broadcast.test.mjs silver.mjs silver.test.mjs server.mjs private.mjs private.test.mjs admin.mjs admin.test.mjs campus.mjs campus.test.mjs family.mjs family.test.mjs intro.mjs intro.test.mjs reflections.mjs reflections.test.mjs planner.mjs society.mjs coop.mjs check.mjs game.test.mjs public-host.test.mjs ./
COPY ps0-crushes.mjs ps0-episodes.mjs ps0-families.mjs ps0-growth.mjs ps0-membership.mjs ps0-memory.mjs ps0-supper.mjs ps0-tau.mjs relationships.mjs reports.mjs ./
COPY public ./public
RUN node --test
ENV PORT=8080 SCHOOL_PUBLIC_HOST=megaschool-development.up.railway.app
CMD ["sh", "-ec", "test \"$RAILWAY_VOLUME_MOUNT_PATH\" = /app/data; chown node:node /app/data; chmod 700 /app/data; exec node --import ./check.mjs server.mjs"]
