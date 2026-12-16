"""Print the PDF outline (bookmarks) as JSON: [[title, page], ...] in document order."""
import json, sys
import pypdf
r = pypdf.PdfReader(sys.argv[1])
out = []
def walk(items):
    for x in items:
        if isinstance(x, list):
            walk(x)
        else:
            out.append([x.title, r.get_destination_page_number(x) + 1])
walk(r.outline)
print(json.dumps(out))
