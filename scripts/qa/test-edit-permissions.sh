#!/bin/bash
# Permission matrix test for news/gallery edit-delete (author-or-director)
set -e
BASE=http://localhost:3000
login() { curl -s -X POST $BASE/api/auth/login -H "Content-Type: application/json" -d "{\"email\":\"$1\",\"password\":\"$2\"}" | python3 -c "import sys,json; print(json.load(sys.stdin)['token'])"; }
DIR=$(login director@csss.edu.et comboni2026)
TEA=$(login yonas.girma@csss.edu.et comboni2026)
STU=$(login abenezer.merid@student.csss.edu.et comboni2026)
api() { curl -s -o /tmp/r.json -w "%{http_code}" -X "$2" "$BASE$1" -H "x-session-token: $3" -H "Content-Type: application/json" ${4:+-d "$4"}; }

echo "== NEWS =="
# 1. teacher creates a story
C=$(api /api/admin/news POST $TEA '{"title":"Yonas test story","body":"A test body for permissions","category":"COMMUNITY","coverPhoto":"","photos":[]}')
echo "teacher create article: $C"; ID=$(python3 -c "import json; print(json.load(open('/tmp/r.json'))['article']['id'])")
# 2. teacher edits own story
C=$(api /api/dm/news PATCH $TEA "{\"id\":\"$ID\",\"title\":\"Yonas edited story\",\"body\":\"Edited body\"}")
echo "teacher PATCH own: $C"
# 3. student tries to edit
C=$(api /api/dm/news PATCH $STU "{\"id\":\"$ID\",\"title\":\"hacked\"}")
echo "student PATCH other: $C (expect 401/403)"
# 4. teacher tries to edit the director-authored story
DIRID=$(curl -s $BASE/api/news -H "x-session-token: $TEA" | python3 -c "
import sys,json
arts=json.load(sys.stdin)['articles']
d=[a for a in arts if a['authorId']=='cmuh48cin0000jjrcpg2n6t1f']
print(d[0]['id'] if d else arts[0]['id'])")
C=$(api /api/dm/news PATCH $TEA "{\"id\":\"$DIRID\",\"title\":\"should not pass\"}")
echo "teacher PATCH director story: $C (expect 403)"
# 5. director edits teacher's story
C=$(api /api/dm/news PATCH $DIR "{\"id\":\"$ID\",\"title\":\"Director touched it\"}")
echo "director PATCH teacher story: $C (expect 200)"
# 6. teacher deletes own story
C=$(api "/api/dm/news?id=$ID" DELETE $TEA)
echo "teacher DELETE own: $C (expect 200)"
# 7. student tries delete
C=$(api "/api/dm/news?id=$DIRID" DELETE $STU)
echo "student DELETE: $C (expect 401/403)"

echo "== GALLERY =="
# 1. teacher creates an album (2 photos from the static school set)
C=$(api /api/admin/gallery POST $TEA '{"title":"Yonas test album","description":"perm test","coverPhoto":"/school/gallery-2.jpg","photos":["/school/gallery-2.jpg","/school/gallery-3.jpg"]}')
echo "teacher create album: $C"; AID=$(python3 -c "import json; print(json.load(open('/tmp/r.json'))['album']['id'])")
# authorId visible to the teacher?
curl -s $BASE/api/gallery -H "x-session-token: $TEA" | python3 -c "
import sys,json
al=[x for x in json.load(sys.stdin)['albums'] if x['id']=='$AID']
print('album authorId resolves to teacher:', al[0]['authorId'] is not None, al[0]['authorId'][:8] if al[0]['authorId'] else '')"
# 2. teacher edits own album
C=$(api /api/dm/gallery PATCH $TEA "{\"id\":\"$AID\",\"title\":\"Yonas edited album\",\"photos\":[\"/school/gallery-2.jpg\",\"/school/gallery-3.jpg\",\"/school/gallery-4.jpg\"],\"coverPhoto\":\"/school/gallery-2.jpg\"}")
echo "teacher PATCH own album: $C (expect 200)"
# 3. teacher patches a seeded album (author null) -> 403
SEED=$(curl -s $BASE/api/gallery -H "x-session-token: $TEA" | python3 -c "
import sys,json
al=[x for x in json.load(sys.stdin)['albums'] if x['authorId'] is None]
print(al[0]['id'])")
C=$(api /api/dm/gallery PATCH $TEA "{\"id\":\"$SEED\",\"title\":\"nope\"}")
echo "teacher PATCH seeded album: $C (expect 403)"
# 4. student tries
C=$(api /api/dm/gallery PATCH $STU "{\"id\":\"$AID\",\"title\":\"hacked\"}")
echo "student PATCH album: $C (expect 401/403)"
# 5. director patches teacher album
C=$(api /api/dm/gallery PATCH $DIR "{\"id\":\"$AID\",\"title\":\"Director version\"}")
echo "director PATCH teacher album: $C (expect 200)"
# 6. teacher deletes own album
C=$(api "/api/dm/gallery?id=$AID" DELETE $TEA)
echo "teacher DELETE own album: $C (expect 200)"
# 7. student delete attempt
C=$(api "/api/dm/gallery?id=$SEED" DELETE $STU)
echo "student DELETE album: $C (expect 401/403)"
echo "== ALL DONE =="
