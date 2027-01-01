from base import *
import random
def z(x): return (x-x.mean())/(x.std()+1e-9)
rs=np.random.RandomState(0)
samp=rs.choice(np.where(okF)[0],3000,replace=False); hub=np.sort(FT@FT[samp].T,1)[:,-40:].mean(1)
sN=rs.choice(np.where(okN)[0],3000,replace=False); hubN=np.sort(NB@NB[sN].T,1)[:,-40:].mean(1)
FR=np.array([wordfreq.zipf_frequency(L[w],'es') for w in pal])
def resol(w): n=norm(w); n=n if n in ix else F.get(n); return ix.get(n)
sec=list(A); IA={s:list(dict.fromkeys(i for i in (resol(w) for w in A[s]) if i is not None and i!=ix[s])) for s in sec}
# campos antiguos
cam={}
for cs,ps in C['campos']:
    for p in ps.split():
        if p in ix: cam.setdefault(ix[p],set()).update(cs.split())
cn={}; 
for v in cam.values():
    for c in v: cn[c]=cn.get(c,0)+1
cl=sorted(cn); ci={c:i for i,c in enumerate(cl)}; CM=np.zeros((N,len(cl)),np.float32)
for i,v in cam.items():
    for c in v: CM[i,ci[c]]=np.log(1+len(cam)/cn[c])
CM/=np.maximum(np.linalg.norm(CM,axis=1,keepdims=True),1e-9)
# grafo: en qué listas de otras secretas sale cada palabra
S=np.array([ix[s] for s in sec]); 
GR=np.zeros((N,len(sec)),np.float32)
for j,s in enumerate(sec):
    for i in IA[s]: GR[i,j]=1
    GR[ix[s],j]=1
simS=FT[S]@FT[S].T+np.maximum(NB[S]@NB[S].T,0)
NOM='zf zn cf cn zc ncen top3 ntop3 campo camcen grafo grafoN rev fr hub okn letras'.split()
def rasgos(s,con):
    j=sec.index(s); i=ix[s]; con=np.array(con)
    f=FT@FT[i]; n=np.maximum(NB@NB[i],0); zf=z(f-.5*hub); zn=z(n-.5*hubN)
    c=1.5*FT[i]+3*FT[con].mean(0); c/=np.linalg.norm(c); zc=z(FT@c-.5*hub)
    cN=1.5*NB[i]+3*NB[con].mean(0); cN/=np.linalg.norm(cN)+1e-9; nc=z(NB@cN-.5*hubN)
    def t3(M):
        Q=M@M[con].T; Q[con,np.arange(len(con))]=-1  # la propia palabra no se cuenta
        return np.sort(Q,1)[:,-3:].mean(1)
    cm=CM@CM[i]; cc=CM@CM[con].mean(0)
    w=simS[j].copy(); w[j]=0; g=GR.copy(); g[:,j]=0
    gs=(g*w).max(1); gn=g@w
    conS=np.zeros(len(sec)); 
    for k in con: conS+=GR[k]
    conS[j]=0; rev=g@conS
    a=pal[i]; tri=lambda q:{('  '+q+' ')[x:x+3] for x in range(len(q)+1)}; ta=tri(a)
    le=np.array([2*len(ta&tri(q))/(len(ta)+len(q)+1) if q[:3]==a[:3] or a[1:4] in q else 0 for q in pal])
    return np.stack([zf,zn,f,n,zc,nc,z(t3(FT)),z(t3(NB)),cm,cc,gs,gn,rev,FR,hub,okN*1.,le],1).astype(np.float32)
