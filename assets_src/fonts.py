# Cuts src/ui/fonts/name.woff2 out of Noto Serif KR (SIL OFL 1.1): the heaviest weight, only the letters in src/game/names.ts.
#   python assets_src/fonts.py C:/Windows/Fonts/NotoSerifKR-VF.ttf
import re, sys
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools.subset import Subsetter, Options
text = ''.join(re.findall(r"'([^']*)'", open('src/game/names.ts', encoding='utf-8').read().split('STARS')[1])) + ' 0123456789'
f = instantiateVariableFont(TTFont(sys.argv[1]), {'wght': 900})
o = Options(); o.flavor = 'woff2'; o.layout_features = ['kern', 'liga']; o.name_IDs = [0, 1, 2, 13, 14]; o.hinting = False
s = Subsetter(o); s.populate(text=text); s.subset(f)
f.flavor = 'woff2'
f.save('src/ui/fonts/name.woff2')
print(len(set(text)), 'letters')
