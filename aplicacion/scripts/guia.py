"""Construye la guía en tamaño carta con capturas reales de la aplicación."""
from pathlib import Path
from reportlab.pdfgen import canvas
from reportlab.lib.pagesizes import letter
from reportlab.lib.colors import HexColor
from reportlab.lib.utils import ImageReader
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.lib.styles import ParagraphStyle
from reportlab.platypus import Paragraph
from reportlab.lib.enums import TA_LEFT
import os

ROOT=Path(__file__).resolve().parents[2]
OUTPUT=ROOT/'output'/'pdf'/'Guía de uso - CRM de Ventas.pdf'
OUTPUT.parent.mkdir(exist_ok=True,parents=True)
for face,filename in [('Segoe','segoeui.ttf'),('Semi','seguisb.ttf'),('Bold','segoeuib.ttf')]:
    pdfmetrics.registerFont(TTFont(face,str(Path(os.environ['WINDIR'])/'Fonts'/filename)))
pdfmetrics.registerFontFamily('Segoe',normal='Segoe',bold='Semi')
WIDTH,HEIGHT=letter
pdf=canvas.Canvas(str(OUTPUT),pagesize=letter,pageCompression=1)
pdf.setTitle('CRM de Ventas | Guía de uso')
pdf.setAuthor('CRM de Ventas')
pdf.setSubject('Ventas de contado, créditos, cobranza, clientes y respaldos')
ink='#10284E'
body='#384F6F'
muted='#5A7091'
blue='#1258D6'
azure='#EDF4FF'
line='#D8E4F3'
left=38
w=WIDTH-2*left

def txt(x,top,text,font='Segoe',size=11,color=body,right=False):
    assert x+pdfmetrics.stringWidth(text,font,size) < WIDTH-12 or right, text
    pdf.setFont(font,size)
    pdf.setFillColor(HexColor(color))
    (pdf.drawRightString if right else pdf.drawString)(x,HEIGHT-top,text)
def rect(x,top,width,height,fill,stroke=None,r=0):
    pdf.setFillColor(HexColor(fill))
    if stroke:
        pdf.setStrokeColor(HexColor(stroke))
        pdf.setLineWidth(.6)
    pdf.roundRect(x,HEIGHT-top-height,width,height,r,stroke=bool(stroke),fill=1)
def paragraph(x,top,width,text,size=10.4,color=body,leading=14.8):
    style=ParagraphStyle('p',fontName='Segoe',fontSize=size,leading=leading,alignment=TA_LEFT,textColor=HexColor(color),splitLongWords=0)
    p=Paragraph(text,style)
    _,height=p.wrap(width,150)
    p.drawOn(pdf,x,HEIGHT-top-height)
    return height
def head(n,section,title,subtitle):
    pdf.bookmarkPage('p'+str(n))
    pdf.addOutlineEntry(title,'p'+str(n))
    rect(0,0,WIDTH,5,blue)
    txt(left,34,'CRM de Ventas','Bold',12.5,ink)
    txt(WIDTH-left,34,section.upper(),'Semi',9,blue,True)
    rect(left,45,w,.7,line)
    txt(left,82,title,'Bold',26,ink)
    txt(left,103,subtitle,'Segoe',11.2,muted)
    rect(left,752,w,.7,line)
    txt(left,772,'Guía de uso    /    Windows 64 bits    /    Versión 1.0','Segoe',9,muted)
    txt(WIDTH-left,772,f'{n}  /  4','Semi',9.3,blue,True)
def picture(name):
    source=ImageReader(str(ROOT/'.qa'/(name+'.png')))
    px,py=source.getSize()
    ww=w-2
    h=ww/px*py
    top=124
    rect(left-1,top-1,ww+4,h+4,'#ffffff',line,7)
    pdf.saveState()
    mask=pdf.beginPath()
    mask.roundRect(left+1,HEIGHT-top-h-1,ww,h,6)
    pdf.clipPath(mask,stroke=0,fill=0)
    pdf.drawImage(source,left+1,HEIGHT-top-h-1,width=ww,height=h)
    pdf.restoreState()
    return top+h+1

def step(n,top,title,text):
    rect(left,top,23,23,azure,r=6)
    txt(left+8,top+16,str(n),'Bold',11,blue)
    txt(left+34,top+11,title,'Semi',12.3,ink)
    h=paragraph(left+34,top+17,w-34,text)
    assert h<=30.1,(n,h,text)
    return top+17+h

def tip(label,content):
    rect(left,678,w,58,azure,r=10)
    txt(left+15,697,label,'Semi',10.8,blue)
    h=paragraph(left+15,702,w-30,content,9.8,body,13.2)
    assert h<=27,(h,content)
    pdf.showPage()

head(1,'Primeros pasos','Configura tu negocio','Trabaja en este equipo sin conexión a internet. La base de datos viene incluida.')
bottom=picture('guia-inicio')
assert bottom<462
step(1,478,'Instala y abre CRM de Ventas',
     'Ejecuta <b>Instalar CRM de Ventas.exe</b> en Windows de 64 bits. Abre el programa desde Inicio o desde el acceso del escritorio. La primera vez verás los saldos en cero.')
step(2,541,'Elige la moneda antes de capturar precios',
     'En <b>Configuración &gt; Editar datos</b>, revisa la moneda y el plazo de crédito. El valor inicial es MXN con 30 días de plazo. La moneda queda fija al registrar el primer precio o venta.')
step(3,605,'Practica con datos ficticios',
     'Pulsa <b>Ver demostración</b>. Las operaciones de prueba son temporales. Pulsa <b>Salir</b> en la parte superior para volver a tus registros antes de capturar una venta real.')
tip('Atajos del teclado','<b>F2</b> abre una venta. <b>Ctrl + K</b> busca clientes, productos y folios. <b>Ctrl + B</b> abre Cobranza. <b>Esc</b> cierra el formulario.')

head(2,'Ventas','Registra una venta','Elige contado si recibes el pago completo. Usa crédito cuando quede un saldo pendiente.')
bottom=picture('corta-credito')
assert bottom<466
step(1,480,'Agrega lo que vendiste',
     'En <b>Nueva venta</b>, escribe la descripción o elige un concepto del catálogo. Indica cantidad y precio. Usa <b>Agregar concepto</b> para otra línea. El descuento es un importe sobre toda la venta.')
step(2,543,'Indica cómo se pagará',
     'En <b>Contado</b>, elige la forma de pago. Puedes dejar el cliente vacío para público general. En <b>Crédito</b>, selecciona o crea el cliente, revisa el vencimiento e indica el anticipo si lo recibiste.')
step(3,606,'Revisa el total y guarda',
     'Pulsa <b>Registrar venta</b>. Conserva el folio para localizarla después. En el detalle puedes imprimir la nota o guardarla en PDF. Las observaciones de la venta aparecen en la nota.')
tip('Ejemplo en pesos mexicanos','Dos organizadores de $480 y una agenda de $320 suman $1,280. Con $80 de descuento, el total es <b>$1,200</b>. Después de recibir $200 de anticipo quedan <b>$1,000 por cobrar</b>.')

head(3,'Cobranza','Abona o liquida una cuenta','Registra cada pago en su venta original para mantener actualizado el saldo del cliente.')
bottom=picture('manual-pago')
assert bottom<466
step(1,480,'Encuentra la cuenta',
     'Abre <b>Cobranza</b> y busca el nombre, teléfono o folio. Las cuentas más atrasadas aparecen primero. Confirma el folio de la venta antes de pulsar <b>Abonar</b>.')
step(2,543,'Captura el dinero recibido',
     'Escribe el importe, fecha y forma de pago. En el ejemplo, un abono de $350 reduce el saldo de $1,000 a <b>$650</b>. Pulsa <b>Guardar abono</b>. Para liquidar, usa <b>Pagar todo</b> y después <b>Liquidar venta</b>.')
step(3,606,'Entrega el recibo o el estado de cuenta',
     'En <b>Historial de pagos</b> de la venta, usa el botón de PDF o de impresión junto al abono. En <b>Clientes</b>, abre la ficha y elige <b>Estado de cuenta</b> para ver todos los saldos abiertos.')
tip('Si te equivocas al capturar','Usa la flecha junto al abono para anularlo. Para corregir un anticipo o una venta, anula la venta y vuelve a registrarla. Indica el motivo. La anulación conserva el historial y no procesa reembolsos.')

head(4,'Control y respaldos','Revisa tus resultados y protege tus datos','La aplicación guarda los movimientos en la cuenta de Windows de este equipo.')
bottom=picture('guia-resumen')
assert bottom<464
step(1,477,'Distingue ventas, cobros y saldos',
     'El periodo filtra las ventas y el dinero recibido, incluidos abonos de ventas previas. <b>Por cobrar</b> reúne todos los saldos actuales e incluye lo vencido. En <b>Reportes</b>, elige las fechas y pulsa <b>Exportar Excel</b>.')
step(2,541,'Programa seguimientos',
     'En <b>Clientes</b>, abre una ficha y selecciona <b>Seguimiento</b> para anotar una actividad y su fecha. Revisa la campana al abrir el programa. Marca el círculo de la actividad al completarla.')
step(3,605,'Conserva una copia fuera del equipo',
     'En <b>Configuración &gt; Guardar respaldo</b>, guarda el archivo <b>.sqlite</b> en otra unidad. El sistema conserva siete copias diarias locales y una copia del último cierre con cambios.')
tip('Para cambiar de equipo o recuperar datos','Instala el programa y usa <b>Configuración &gt; Restaurar</b>. Verifica el archivo y las cantidades antes de confirmar. La copia reemplaza la base actual. El sistema guarda la base anterior en la carpeta de respaldos.')
pdf.save()
print(OUTPUT)

