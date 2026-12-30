import re,shutil,subprocess,sys,os,zipfile,glob
bt=sorted(glob.glob(os.environ['ANDROID_HOME']+'/build-tools/*'))[-1]
P='assets/public/index.html'
html=lambda a:zipfile.ZipFile(a).read(P).decode()
strip_js=lambda s:re.sub(r'<script[^>]*src="\./src/ui/main\.js"[^>]*></script>','',s)
V={
 'old':('old.apk',lambda s:s),
 'new':('new.apk',lambda s:s),
 'blank':('new.apk',lambda s:'<!doctype html><html><body style="margin:0;background:#04091a;color:#fff">.</body></html>'),
 'nojs':('new.apk',strip_js),
 'jsonly':('new.apk',lambda s:s.replace('</head>','<style>#stage{display:none!important}</style></head>')),
 'nohero':('new.apk',lambda s:s.replace('</head>','<style>.hero img{visibility:hidden}.hero{mask-image:none!important;-webkit-mask-image:none!important}</style></head>')),
}
if not os.path.exists('k.jks'):subprocess.check_call('keytool -genkeypair -keystore k.jks -storepass android -keypass android -alias a -keyalg RSA -validity 99 -dname CN=probe'.split())
for k,(a,f) in V.items():
  h=html(a);n=f(h)
  if k not in('old','new'):assert n!=h,k
  with zipfile.ZipFile(a) as i,zipfile.ZipFile('t.apk','w') as o:
    for e in i.infolist():
      if e.filename.startswith('META-INF/') and re.search(r'\.(SF|RSA|MF)$',e.filename):continue
      d=i.read(e);o.writestr(e,n.encode() if e.filename==P else d,compress_type=e.compress_type)
  subprocess.check_call([bt+'/zipalign','-f','-p','4','t.apk',f'v_{k}.apk']);subprocess.check_call([bt+'/apksigner','sign','--ks','k.jks','--ks-pass','pass:android',f'v_{k}.apk'])
