import sys; from PIL import Image,ImageDraw
I=[Image.open(f).convert('RGB') for f in sys.argv[2:]]; s=max(1,1920//I[0].width); I=[i.resize((i.width*s,i.height*s),0) for i in I]
O=Image.new('RGB',(max(i.width for i in I),sum(i.height for i in I))); y=0
for i,f in zip(I,sys.argv[2:]): O.paste(i,(0,y)); ImageDraw.Draw(O).text((4,y+4),f.split('/')[-1],fill='yellow'); y+=i.height
O.save(sys.argv[1])
