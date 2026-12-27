from pathlib import Path as P
import gzip,json,base64,subprocess
subprocess.run(['node_modules/.bin/esbuild','app.js','--bundle','--minify','--outfile=app.min.js'],check=True)
enc=lambda p:base64.b64encode(gzip.compress(P(p).read_bytes(),mtime=0)).decode()
parts={str(f):enc(f) for f in P('Parts').glob('*.glb')}
html=P('page.html').read_text().replace('PARTDATA','{};'+''.join('</script><script>parts['+json.dumps(f)+']='+json.dumps(v)+';' for f,v in parts.items())+'const noop=0').replace('PLANDATA',P('builds.json').read_text()).replace('JSCODE',P('app.min.js').read_text())
for f in ['three']:html+='<!--'+P('node_modules/'+f+'/LICENSE').read_text()+'-->'
html+="<!--"+P("Licences/fflate.txt").read_text()+"-->"
P('Scrapzilla-Garage-v2.html').write_text(html)
