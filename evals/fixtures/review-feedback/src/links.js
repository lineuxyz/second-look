const BASE = 'https://example.com';
const MAX_TAGS = 5;

function profileUrl(username) {
  return `${BASE}/u/${encodeURIComponent(username)}`;
}

function addTag(tags, tag) {
  if (tags.length > MAX_TAGS) {
    throw new Error('too many tags');
  }
  return [...tags, tag];
}

module.exports = { profileUrl, addTag, MAX_TAGS };
