from flask import Flask, request, send_file
from reportlab.pdfgen import canvas
from reportlab.lib.pagesizes import inch
import os
import tempfile
from barcode import Code39
from barcode.writer import ImageWriter
from reportlab.platypus import Image
from reportlab.pdfbase import pdfmetrics

app = Flask(__name__)

@app.route('/create_labels', methods=['POST'])
def create_labels():
    products = request.json
    filename = generate_pdf(products)
    return send_file(filename, as_attachment=True)

def generate_pdf(products):
    filename = os.path.join(tempfile.gettempdir(), "ProductLabels.pdf")
    
    # Custom page size of 2x1 inch
    custom_pagesize = (2*inch, 1*inch)

    c = canvas.Canvas(filename, pagesize=custom_pagesize)
    
    # label width and height are the same as the page size
    label_width = custom_pagesize[0]
    label_height = custom_pagesize[1]

    for i, product in enumerate(products):
        generate_label(c, 0, 0, label_width, label_height, product)
        c.showPage()  # this starts a new page

    c.save()
    return filename

def generate_label(c, x, y, width, height, product):
    # Set the origin (lower-left corner)
    c.translate(x, y)
    c.rect(0, 0, width, height)
    
    # Get the product name and size with smaller font
    product_info = product['name'] + " " + str(product['size'])
    font_size = 8  # Reduced initial font size
    text_width = pdfmetrics.stringWidth(product_info, "Helvetica", font_size)
    
    while text_width > (width - 20):
        font_size -= 0.5
        text_width = pdfmetrics.stringWidth(product_info, "Helvetica", font_size)
    
    # Adjust vertical positions to be more compact
    c.setFont("Helvetica", max(1, font_size))
    c.drawCentredString(width/2, height-12, product_info)  # Moved up from -15
    
    # Draw the condition and price with smaller font
    condition_and_price = product['condition'] + " $" + product['price']
    c.setFont("Helvetica", 6)
    c.drawCentredString(width/2, height-22, condition_and_price)  # Moved up from -27
    
    # Draw packaging if provided with smaller font
    if 'packaging' in product:
        c.setFont("Helvetica", 5)  # Reduced from 6 to 5
        c.drawCentredString(width/2, height-30, product['packaging'])  # Moved up from -37
    
    # Generate barcode (adjusted position)
    writer = ImageWriter()
    writer.module_width = 0.5
    writer.module_height = 20.0
    writer.dpi = 300
    ean = Code39(product['barcode'], writer=writer, add_checksum=False)
    
    with tempfile.NamedTemporaryFile(suffix='.png', delete=False) as tmp:
        barcode_image = ean.save(tmp.name)
        barcode_img = Image(barcode_image, width=width-5, height=height/2)
        barcode_img.drawOn(c, width/2 - (width-5)/2, 2)
        os.unlink(tmp.name)
    
    c.resetTransforms()

if __name__ == '__main__':
    app.run(debug=True, host='0.0.0.0')