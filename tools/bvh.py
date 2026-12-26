import numpy as np,glob,sys,re

def load(p):
    L=open(p).read().split('MOTION');J=[];st=[]
    for l in L[0].splitlines():
        t=l.split()
        if not t: continue
        if t[0] in('ROOT','JOINT'): J.append(dict(n=t[1],p=st[-1] if st else -1,ch=[])); cur=len(J)-1
        elif t[0]=='End': J.append(dict(n=J[cur]['n']+'_end',p=cur,ch=[])); cur=len(J)-1
        elif t[0]=='{': st.append(cur)
        elif t[0]=='}': st.pop()
        elif t[0]=='OFFSET': J[cur]['o']=np.array(list(map(float,t[1:4])))
        elif t[0]=='CHANNELS': J[cur]['ch']=t[2:]
    m=L[1].strip().splitlines(); ft=float(m[1].split()[-1]); D=np.array([list(map(float,x.split())) for x in m[2:]])
    return J,ft,D
def rot(ax,a):
    c,s=np.cos(a),np.sin(a);z=np.zeros_like(c);o=np.ones_like(c)
    M={'X':[o,z,z,z,c,-s,z,s,c],'Y':[c,z,s,z,o,z,-s,z,c],'Z':[c,-s,z,s,c,z,z,z,o]}[ax]
    return np.stack(M,-1).reshape(-1,3,3)
def fk(J,D):
    k=0;P=[];R=[]
    for j in J:
        off=np.tile(j['o'],(len(D),1));r=np.tile(np.eye(3),(len(D),1,1))
        for c in j['ch']:
            v=D[:,k];k+=1
            if 'position' in c: off[:,'XYZ'.index(c[0])]+=v - (0 if j['p']<0 else j['o']['XYZ'.index(c[0])])
            else: r=r@rot(c[0],np.radians(v))
        if j['p']<0: P.append(off);R.append(r)
        else:
            q=j['p'];P.append(P[q]+np.einsum('nij,nj->ni',R[q],off));R.append(R[q]@r)
    return np.stack(P,1),np.stack(R,1)
if __name__=='__main__':
    import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
    fs=sys.argv[2:];fig,ax=plt.subplots(len(fs),1,figsize=(22,2.6*len(fs)))
    for a,f in zip(np.atleast_1d(ax),fs):
        J,ft,D=load(f'mc/{f}.bvh');P,R=fk(J,D[1:]);h=P[0,0,1];N=len(P);s=max(1,N//26)
        for i,t in enumerate(range(0,N,s)):
            c=P[t,0].copy();d=P[-1,0]-P[1,0];d[1]=0;d/=np.linalg.norm(d)+1e-9
            for n,j in enumerate(J):
                if j['p']>=0:
                    A,B=P[t,n],P[t,j['p']];col='r' if j['n'].startswith('L') and 'Low' not in j['n'] else 'b'
                    a.plot([i*18+(A-c)@d,i*18+(B-c)@d],[A[1],B[1]],col,lw=1)
            a.text(i*18,-6,str(t),fontsize=8)
        a.set_aspect('equal');a.set_title(f'{f} N={N} ft={ft:.4f} dist={np.linalg.norm(P[-1,0]-P[1,0]):.0f}',fontsize=8,loc='left');a.axis('off')
    plt.tight_layout();plt.savefig(sys.argv[1],dpi=62)
    print([j['n'] for j in J])
