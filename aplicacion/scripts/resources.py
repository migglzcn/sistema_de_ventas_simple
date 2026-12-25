"""Personaliza los recursos del ejecutable de distribución para Windows."""
from pathlib import Path
from struct import pack,unpack_from
import sys
import win32api

def align(data):
    return data + b'\x00'*(-len(data)%4)
def wide(value):
    return (value+'\0').encode('utf-16-le')
def block(key,value=b'',children=(),text=True):
    body=align(b'\0'*6 + wide(key)) + value
    for part in children:
        body=align(body) + part
    return pack('<HHH',len(body),len(value)//(2 if text else 1),int(text))+body[6:]
def info(version):
    name='CRM de Ventas'
    major,minor,fix=[int(x) for x in version.split('.')]
    ver1,ver2=(major<<16)+minor,fix<<16
    fixed=pack('<13I',0xFEEF04BD,0x10000,ver1,ver2,ver1,ver2,0x3F,0,0x40004,1,0,0,0)
    strings={'FileDescription':name,'FileVersion':version+'.0','InternalName':'CRMdeVentas',
             'OriginalFilename':name+'.exe','ProductName':name,'ProductVersion':version,
             'LegalCopyright':'CRM de Ventas. Licencias de terceros incluidas en la distribución.'}
    strings_table=block('040904B0',children=[block(k,wide(v)) for k,v in strings.items()])
    return block('VS_VERSION_INFO',fixed,[block('StringFileInfo',children=[strings_table]),
        block('VarFileInfo',children=[block('Translation',pack('<HH',1033,1200),text=False)])],text=False)
def update(exe,version):
    ico=(Path(__file__).resolve().parent.parent/'desktop'/'ventas.ico').read_bytes()
    count=unpack_from('<H',ico,4)[0]
    group=ico[:6]
    target=win32api.BeginUpdateResource(str(exe),False)
    try:
        for idx in range(count):
            pos=6+16*idx
            size,offset=unpack_from('<II',ico,pos+8)
            group+=ico[pos:pos+12]+pack('<H',idx+1)
            win32api.UpdateResource(target,3,idx+1,ico[offset:offset+size],1033)
        win32api.UpdateResource(target,14,1,group,1033)
        win32api.UpdateResource(target,16,1,info(version),1033)
    except Exception:
        win32api.EndUpdateResource(target,True)
        raise
    win32api.EndUpdateResource(target,False)

if __name__=='__main__':
    update(Path(sys.argv[1]),sys.argv[2])

