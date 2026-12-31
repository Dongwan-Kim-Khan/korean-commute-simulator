# Cuts the two typefaces that come with the game down to the letters it uses (both SIL OFL 1.1).
#   python assets_src/fonts.py NotoSerifKR-VF.ttf       src/ui/fonts/name.woff2: the names of the bosses (src/game/names.ts)
#   python assets_src/fonts.py BlackHanSans-Regular.ttf src/ui/fonts/front.woff2: what stands on the title beside the logo
import re, sys
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools.subset import Subsetter, Options
FRONT = '퇴근길 빌런 참교육 게임 시작 이어하기 불러오는 중 다시 받기 기록 카드 월화수목금요일 끝없는 막차 0123456789'
f = TTFont(sys.argv[1])
name = 'fvar' in f
if name: f = instantiateVariableFont(f, {'wght': 900})
text = ''.join(re.findall(r"'([^']*)'", open('src/game/names.ts', encoding='utf-8').read().split('STARS')[1])) + ' 0123456789' if name else FRONT
o = Options(); o.flavor = 'woff2'; o.layout_features = ['kern', 'liga']; o.name_IDs = [0, 1, 2, 13, 14]; o.hinting = False
s = Subsetter(o); s.populate(text=text); s.subset(f)
f.flavor = 'woff2'
f.save(f"src/ui/fonts/{'name' if name else 'front'}.woff2")
print(len(set(text)), 'letters')
