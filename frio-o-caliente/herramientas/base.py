# Lee las fuentes y prepara el vocabulario y los vectores. Ver el apartado
# «Cambiar palabras» de LEEME.md para saber de dónde se baja cada fuente.
import os,json,re,unicodedata,glob,numpy as np,wordfreq,simplemma
from spacy.vocab import Vocab
def norm(w):
    w=unicodedata.normalize('NFD',w.lower()); w=''.join(c for c in w if not('\u0300'<=c<='\u036f' and c!='\u0303')); return unicodedata.normalize('NFC',w)
FUENTES=os.environ['FUENTES']
V=Vocab().from_disk(glob.glob(FUENTES+'/es_core_news_lg/*/vocab')[0])
AQUI=os.path.dirname(os.path.abspath(__file__))+'/'; R=AQUI+'../datos/'
P=json.load(open(AQUI+'palabras_base.json')); C=json.load(open(AQUI+'campos.json')); d=json.load(open(AQUI+'vocabulario.json'))
L=dict(d['L']);F=dict(d['F']);X=list(d['X'])
A={}
for l in open(AQUI+'asociaciones.txt').read().splitlines():
    k,v=l.split(':'); k=norm(k); A[k]=[w for w in v.split() if norm(w)!=k]
EX='spa mindfulness tumbona netflix youtube instagram tiktok twitter emoji selfie podcast streaming gamer wifi bluetooth doctora profesora actriz emperatriz autista autismo neurodivergente neurotípico stimming ecolalia sensorial sobrecarga empatía hipersensibilidad masking enmascaramiento infinito chanclas sudadera hoodie vaqueros leggings nachos kebab sushi ramen burrito aguacate kiwi quinoa tofu vegano hámster panda koala suricata mapache nutria perezoso pokémon lego minecraft anime manga cómic superhéroe zombi alienígena ovni dron patinete skate segway teletrabajo finde siestón cachivache trasto chisme croqueta churro horchata turrón polvorón mazapán roscón cabalgata petardo verbena falla sevillana castañuela peineta botijo abanico persiana brasero futbolín billar bolera karaoke discoteca festival'.split()
EX+='''reforma demanda influencia protesta aporte logro hincha convivencia recorte apoyo recuerdo coordenada desecho intercambio basket folklore reggae ticket closet empanada descaro derroche póker collage desinterés thriller sketch buffet tarot ceviche arepa ojera atajo cassette macarrón albóndiga kayak tamal tomillo regata dislexia estampilla cocktail whiskey serotonina flashback geisha haiku kimono grunge snob antioxidante dejadez deshonra desencanto desengaño desgana desdicha escabeche chapuza butano pasamanos descampado pesadez hincapié desahogo desnivel boomerang ahijado almohadilla baratija smoking snack motocross tintín bouquet corchete espinilla palpitación callejuela guagua monaguillo paella habichuela chuche agujeta entretiempo codazo desarraigo ingratitud desmayo rebelde pizarrón retoque autorretrato mediodía osteoporosis ibuprofeno emoticono encuadre inmadurez deshonesto ruidoso inquieto intuitivo anaranjado azulado surreal flauta torpedo jeep performance fitness stock contorno derbi pronombre modo celulitis remo descrédito desconcierto acequia tirón atributo insumo torero mosquetero charro mariachi yankee sponsor remake micro coche trekking zapping acorde impulso conserva feedback pole twist bóxer toner folk funk rebote cuesta viñeta'''.split()
for w in [x for v in A.values() for x in v]+EX:
    n=norm(w)
    if n in F and n not in X and V.has_vector(w) and simplemma.lemmatize(w,'es')!=w: continue
    if n not in L: L[n]=w; F.pop(n,None); X=[x for x in X if x!=n]
VET=set(P['vetadas'])
MAS='abusar abuso acosador acoso acosar ahorcado ahorcamiento ahorcar anal anfetamina anfetaminas ano asesino canibalismo cachondo cagadero caca carajo chingar chupar chupada clitoris coito conchudo consolador copular crack culero decapitacion decapitar degollado degollar descuartizar droga drogadiccion drogar erecto erectil ereccion escroto esperma espermatozoide excitacion excitante excitar eyaculacion eyacular fetiche fetichismo fetichista fornicacion fornicar glande gonorrea guarro hachis hijoputa imbecilidad ladilla lesbianismo lsd lujurioso mamar mamada mamado mamon mamona maltratador maltrato marico masoquismo masoquista masturbador meado metanfetamina morfina mutilacion mutilar nalga nazismo necrofilia ojete opio orgia ostia pajero pajera pederasta pederastia pedorro penetrar penetrante pezon porron prepucio preservativo prostituir putear putero retrasar sarasa sexi sexy sifilis sodomia stripper striptease suicidio suicida tarado testicular teton tetona torturador tortura violacion vibrador vulva yonqui zoofilia terrorista terrorismo hitler nazi bulimia anorexia mongola cocas puteo sexo burdel gordinflon esclavitud cadaver'.split()
for q in 'retrasar penetrante cocas porron mongola cadaver esclavitud caca tortura asesino'.split(): MAS.remove(q)
VET-={'polvo','capullo'}; VET|=set(MAS); VET-={'transexual','loco','loca'}&{'transexual'}
L={n:w for n,w in L.items() if n not in VET}; F={f:l for f,l in F.items() if f not in VET}
def mejorf(n):
    if n in P['tildes']: return P['tildes'][n].lower()
    return d['L'].get(n,n if n!='tokio' else n)
OTRAS=set(X)|VET|{'mercadona','lidl','carrefour','ikea','barcelona','madrid','españa','zaragoza','sevilla','bilbao','cataluña','galicia','asturias','murcia','oviedo','salamanca','burgos','valladolid','santander','tokio','disney','nintendo','mario','messi','iphone','android','amazon','microsoft','babilonia','uruguay','washington','bogota','montevideo','guadalajara','cartagena','tenerife','malaga','granada','toledo','pamplona','huelva','badajoz','albacete','castellon','gerona','lugo','zamora','logroño','cantabria','segovia','caceres','budapest','vietnam','pakistan','irak','kenia','bielorrusia','angola','kiev','helsinki','lituania','rumania','eslovenia','parma','sony','siemens','stop','show','look','hardware','pack','rating','staff','script','spot'}
for q in 'cobra angustiado anticuado apasionado podrido heladera feriado atascado obstinado malhumorado malcriado deshidratado sosegado cansado agotado callado'.split():
    L[q]=q; F.pop(q,None)
PROP_=0
EXN={norm(x) for x in EX}
for n in OTRAS:
    if n not in L: L[n]=mejorf(n); F.pop(n,None)
for q in 'bodalo calmate casale casate gasolinazo hospitalet manolete mercadona preguntale preguntame preguntales preguntate preguntanos puertolas tomatelo tomatela periodica'.split(): F.pop(q,None)
PROP=C['propias']
for n,w in dict(autista='autista',hiperfoco='hiperfoco',stimming='stimming',masking='masking',enmascaramiento='enmascaramiento',neurodivergente='neurodivergente',neurodivergencia='neurodivergencia',neurotipico='neurotípico',hipersensibilidad='hipersensibilidad',burnout='burnout',tdah='TDAH').items(): L[n]=w
pal=sorted(L); ix={w:i for i,w in enumerate(pal)}; N=len(pal)
def vec(w):
    for x in (w,w.capitalize(),norm(w)):
        if V.has_vector(x): return V.get_vector(x)
    return np.zeros(300,np.float32)
FT=np.array([vec(L[w]) for w in pal],np.float32); okF=np.linalg.norm(FT,axis=1)>0
FT/=np.maximum(np.linalg.norm(FT,axis=1,keepdims=True),1e-9); mu=FT[okF].mean(0); FT[okF]-=mu
U,S_,Vt=np.linalg.svd(FT[okF][::3],full_matrices=False); 
for k in range(2): FT-=np.outer(FT@Vt[k],Vt[k])
FT/=np.maximum(np.linalg.norm(FT,axis=1,keepdims=True),1e-9)
b=open(FUENTES+'/vectores.bin','rb').read(); i=b.index(b'\n'); cab=json.loads(b[:i]); M=np.frombuffer(b[i+1:],np.int8).reshape(-1,300).astype(np.float32); M/=np.linalg.norm(M,axis=1,keepdims=True)
NB=np.zeros((N,300),np.float32); 
for j,w in enumerate(cab['palabras']):
    if w in ix: NB[ix[w]]=M[j]
okN=np.linalg.norm(NB,axis=1)>0
print('N',N,'formas',len(F),'raras',len(X),'sin FT',int((~okF).sum()),[pal[i] for i in np.where(~okF)[0]][:40])

for w,bs in PROP.items():
    if w in ix and w not in('autista',):
        b=[ix[q] for q in bs if q in ix]
        for M_ in (FT,NB):
            v=M_[b].mean(0); q=np.linalg.norm(v)
            if q>0: M_[ix[w]]=v/q
okF=np.linalg.norm(FT,axis=1)>0; okN=np.linalg.norm(NB,axis=1)>0
