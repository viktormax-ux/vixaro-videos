import sys,glob
from PIL import Image
d=sys.argv[1]; out=sys.argv[2]
fs=sorted(glob.glob(d+'/*.png'),key=lambda f:float(f.split('/t')[-1][:-4]))
cols=5; rows=(len(fs)+cols-1)//cols
W=Image.new('RGB',(278*cols,490*rows),'white')
for i,f in enumerate(fs): W.paste(Image.open(f).resize((270,480)),((i%cols)*278,(i//cols)*490))
W.save(out)
