"""Extend conservative God-speech index using reviewed contiguous KJV passages.
No inference from keywords; each block has an explicit speaker in its context.
"""
import json,re

# Book, chapter, verse numbers, and the context identifying the speaker.
BLOCKS=[
    ("Joshua",1,[2,3,4,5,6,7,8,9],"Joshua 1:1 identifies the LORD speaking to Joshua"),
    ("Isaiah",41,[8,9,10,11,12,13],"Isaiah 41:8-14 identifies the speaker as the LORD, Israel's God"),
    ("Isaiah",43,[3,4,6,7],"Isaiah 43:1 introduces the LORD speaking to Jacob/Israel"),
    ("Isaiah",49,[15,16],"Isaiah 49:14-18: the LORD responds to Zion's complaint"),
    ("Isaiah",1,[16,17,19],"Isaiah 1:18 and 1:20 identify the LORD as speaker"),
    ("Jeremiah",29,[12,13],"Jeremiah 29:10 introduces the LORD's words to the exiles"),
    ("Habakkuk",2,[3,4],"Habakkuk 2:2 introduces the LORD's answer"),
    ("Isaiah",55,[9,10,11],"Isaiah 55:8 explicitly identifies the LORD"),
]
# Exact uninterrupted portions of mixed attribution/speech verses.
EXCERPTS=[
    ("Isaiah",41,14,"I will help thee,","Fear not, thou worm Jacob, and ye men of Israel; I will help thee,"),
    ("Isaiah",1,18,"though your sins be as scarlet","though your sins be as scarlet, they shall be as white as snow; though they be red like crimson, they shall be as wool."),
    ("Isaiah",1,20,"But if ye refuse","But if ye refuse and rebel, ye shall be devoured with the sword:"),
    ("Isaiah",55,8,"For my thoughts","For my thoughts are not your thoughts, neither are your ways my ways,"),
    ("Habakkuk",2,2,"Write the vision","Write the vision, and make it plain upon tables, that he may run that readeth it."),
]
def patch_speech(raw):
    corpus=re.search(rb'^const FULL_KJV_DATA = (.+);$',raw,re.M)
    index=re.search(rb'^const DIRECT_SPEECH_ENTRIES = (.+);$',raw,re.M)
    if not corpus or not index: raise ValueError("Missing original corpus/index")
    data=json.loads(corpus[1]); entries=json.loads(index[1])
    existing={(e[0],int(e[1]),int(e[2]),e[3]) for e in entries}
    additions=[]
    def add(book,ch,vs,words):
        text=data[book][str(ch)][str(vs)]
        if not words or words not in text:
            raise ValueError("Speech is not exact KJV: "+str((book,ch,vs)))
        key=(book,ch,vs,"God")
        if key not in existing:
            additions.append([book,ch,vs,"God",words]);existing.add(key)
    for book,ch,verses,context in BLOCKS:
        for vs in verses: add(book,ch,vs,data[book][str(ch)][str(vs)])
    for book,ch,vs,marker,words in EXCERPTS:
        if marker not in words: raise ValueError("Incorrect speech marker")
        add(book,ch,vs,words)
    # Keep original line count and preserve all original entries.
    return raw[:index.start(1)]+json.dumps(entries+additions,ensure_ascii=False,separators=(",",":")).encode()+raw[index.end(1):]
