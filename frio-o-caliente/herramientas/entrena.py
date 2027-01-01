from rasgos import *
import lightgbm as lgb
rng=random.Random(7)
def grupo(s,con,test,nn=500,nd=200):
    X_=rasgos(s,con); ex=set(IA[s])|{ix[s]}; base=X_[:,0]+X_[:,1]+X_[:,4]
    dur=[i for i in np.argsort(-base)[:1500] if i not in ex]; neg=rng.sample(dur,nd)+[i for i in rng.sample(range(N),nn) if i not in ex]
    ids=list(test)+neg; y=[1]*len(test)+[0]*len(neg); return X_[ids],y
def mide(r,t):
    r=np.array(r); print(f'{t:22} mediana {int(np.median(r)):4}  <=25 {np.mean(r<=25):.0%}  <=150 {np.mean(r<=150):.0%}  <=600 {np.mean(r<=600):.0%}  <=2000 {np.mean(r<=2000):.0%}')
com=FR>=3.0  # palabras corrientes: solo estas ocupan puesto
print('corrientes',com.sum())
def puestos(sc,i):
    sc=sc.copy(); sc[i]=1e9; o=np.argsort(-sc); p=np.empty(N,int); k=np.cumsum(com[o]|(o==i)); p[o]=np.where(com[o]|(o==i),k,k+1); return p
mit={}
for s in sec:
    t=IA[s][:]; rng.shuffle(t); mit[s]=(t[:len(t)//2],t[len(t)//2:])
par=dict(objective='lambdarank',learning_rate=.05,num_leaves=15,min_data_in_leaf=40,feature_fraction=.7,bagging_fraction=.8,bagging_freq=1,lambda_l2=5,verbose=-1,seed=3,lambdarank_truncation_level=60)
# modelo final con todo
X_,Y,G=[],[],[]
for s in sec:
    a,b=mit[s]
    for con,t in((a,b),(b,a)): x,y=grupo(s,con,t); X_.append(x);Y+=y;G.append(len(y))
m=lgb.train(par,lgb.Dataset(np.concatenate(X_),Y,group=G),260); m.save_model(AQUI+'modelo.txt')
