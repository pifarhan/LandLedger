import yaml,os
from pathlib import Path
cfg=lambda n:yaml.safe_load(open('config/'+n+'.yaml'))
def put(n,d):Path(n+'.yaml').write_text(yaml.safe_dump(d))
put('orgs',dict(OrdererOrgs=[dict(Name='Ord',Domain='ord.test',EnableNodeOUs=True,Specs=[dict(Hostname='orderer',SANS=['127.0.0.1'])])],PeerOrgs=[dict(Name=x,Domain=x.lower()+'.test',EnableNodeOUs=True,Template={'Count':1,'SANS':['127.0.0.1']},Users={'Count':1}) for x in ('R','L')]))
def org(x,port):
 name=x+'MSP'
 a=dict(Name=name,ID=name,MSPDir='crypto-config/'+('orderer' if not port else 'peer')+'Organizations/'+x.lower()+'.test/msp',Policies={k:dict(Type='Signature',Rule=f"OR('{name}.{r}')") for k,r in [('Admins','admin'),('Readers','member'),('Writers','member'),('Endorsement','peer')]})
 if port:a['AnchorPeers']=[dict(Host='127.0.0.1',Port=port)]
 else:a['OrdererEndpoints']=['127.0.0.1:7050']
 return a
c=cfg('configtx');o=c['Orderer'];o.pop('EtcdRaft');o.pop('Kafka');o.update(Organizations=[org('Ord',0)],BatchTimeout='50ms')
peers=[org('R',7051),org('L',8051)]
put('configtx',dict(Profiles=dict(Sys=dict(c['Channel'],Orderer=o,Consortiums={'Cons':{'Organizations':peers}}),App=dict(c['Channel'],Consortium='Cons',Application=dict(c['Application'],Organizations=peers)))))
core=cfg('core');core['chaincode']['externalBuilders'][0]['path']=os.getcwd()+'/builders/ccaas'
put('core',core)
