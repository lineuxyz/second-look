const http = require('node:http');
const { profileUrl } = require('./links');

// Redirects /go/<name> to the public profile page.
http.createServer((req, res) => {
  const name = decodeURIComponent(req.url.replace(/^\/go\//, ''));
  res.writeHead(302, { Location: profileUrl(name) });
  res.end();
}).listen(3000);
