#!/usr/bin/env python3
"""Erzeugt die erfundene Lohnbescheinigung test/fixtures/cert_A.pdf (braucht reportlab)."""
import os
from reportlab.lib.pagesizes import A4
from reportlab.pdfgen import canvas
out = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'fixtures', 'cert_A.pdf')
c = canvas.Canvas(out, pagesize=A4); y = 800
for size, line in [(14, 'Beispiel S.A.'), (12, 'Certificat de rémunération 2025'), (11, 'Salarié: MUSTER Max  Matricule 1980010112345'), (11, 'Rémunération brute 72.000,00'), (11, 'Cotisations sociales 8.000,00'), (11, "Retenue d'impôt 11.000,00"), (11, 'CIS 0,00'), (11, 'CI-CO2 0,00'), (11, 'Frais de déplacement (FD) 891,00')]:
    c.setFont('Helvetica', size); c.drawString(60, y, line); y -= 26
c.save(); print(out)
