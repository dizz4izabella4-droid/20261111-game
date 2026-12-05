"""Generate the standalone HTML from the editable app. Python 3, no packages."""
from pathlib import Path

root = Path(__file__).resolve().parent
html = (root / 'index.html').read_text()
html = html.replace('<link rel="stylesheet" href="styles.css">', '<style>\n' + (root / 'styles.css').read_text() + '\n</style>')
for filename in ['data.js', 'engine.js', 'app.js']:
    html = html.replace('<script defer src="' + filename + '"></script>', '')
    code = (root / filename).read_text().replace('</script', '<\\/script')
    html = html.replace('</body>', '<script>\n' + code + '\n</script>\n</body>')
(root / 'play.html').write_text(html)
print('Generated play.html')
