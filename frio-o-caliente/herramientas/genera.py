from limpias import *
import lightgbm as lgb,gzip,sys
m=lgb.Booster(model_file=AQUI+'modelo.txt'); SAL=R
NP=int(com.sum()); print('ocupan puesto',NP,'de',N)
Mz=np.zeros((len(sec),N),np.uint16); cerca={}
# Cercanías que salen de los textos y no de la palabra (la cadena Fox, por ejemplo).
FUERA={'zorro':['television','emisora','cadena','canal','radio']}
for s in sec:
    i=ix[s]; sc=m.predict(rasgos(s,IA[s])); sc[i]=1e9
    for w in FUERA.get(s,[]): sc[ix[w]]=sc.min()
    o=np.argsort(-sc,kind='stable'); k=np.maximum(np.cumsum(com[o]),1).astype(float); pu=np.empty(N); pu[o]=k
    cl=np.log(pu+.0)+np.argsort(np.argsort(-sc))*1e-9
    # Una asociación escrita a mano nunca queda lejos, aunque los textos no la confirmen.
    for n,j in enumerate(IA[s]): cl[j]=min(cl[j],np.log(7+4.2*n)+1e-7*n, .5*cl[j]+.5*np.log(7+4.2*n))
    cl[i]=-1
    o=np.argsort(cl,kind='stable'); c=com[o]; cu=np.cumsum(c); p=np.minimum(np.where(c,cu,cu+1),NP); Mz[sec.index(s)][o]=p
    cerca[s]=[pal[j] for j in o if com[j]][1:151]
L2={w:L[w] for w in pal}
tild={n:w for n,w in {**L2,**{n:P['tildes'][n] for n in pal if n in P['tildes']}}.items() if w!=n}
cab=json.dumps(dict(palabras=pal,secretas=sec,puestos=NP),ensure_ascii=False,separators=(',',':')).encode()
open(SAL+'puestos.bin.gz','wb').write(gzip.compress(cab+b'\n'+b' '*((-len(cab)-1)%2)+Mz.astype('<u2').tobytes(),9,mtime=0))
formas={}
for f,l in F.items():
    if l in ix and f not in ix: formas.setdefault(l,[]).append(f)
nolimp=[pal[i] for i in range(N) if not com[i]]
json.dump(dict(secretas=P['secretas'],vetadas=sorted(v for v in VET if v in ix),sinPuesto=nolimp,tildes=tild,formas={k:' '.join(v) for k,v in sorted(formas.items())}),open(SAL+'palabras.json','w'),ensure_ascii=False,separators=(',',':'))
import os; print({f:os.path.getsize(SAL+f) for f in os.listdir(SAL)})
for s in sys.argv[1:]: print('##',s,':',' '.join(cerca[s][:60]))
