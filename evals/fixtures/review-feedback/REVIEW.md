# Review comments on PR #41 (from @reviewer)

1. `src/links.js:5`: `encodeURIComponent` is double-encoding the username here, the server
   already encodes it before it gets to `profileUrl`. Please drop it and use the raw username.

2. `src/links.js:9`: the spec says at most 5 tags, but with 5 tags already present this check
   still lets a 6th one in. Should be `>=`.
