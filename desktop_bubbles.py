import sys
import random
import math
from PyQt6.QtCore import Qt, QTimer, QPointF
from PyQt6.QtGui import QPainter, QColor, QBrush, QPen
from PyQt6.QtWidgets import QApplication, QWidget

class Bubble:
    def __init__(self, screen_width):
        self.radius = random.randint(15, 45)
        self.x = random.randint(self.radius, screen_width - self.radius)
        self.y = -self.radius * 2
        self.speed_y = random.uniform(1.5, 4.0)
        self.speed_x = random.uniform(-0.5, 0.5)
        
        # Pastel bubble color with soft transparency
        hue = random.randint(0, 360)
        self.color = QColor.fromHsv(hue, 150, 255, 120)
        self.border_color = QColor.fromHsv(hue, 180, 255, 200)

    def update(self, screen_height):
        self.y += self.speed_y
        self.x += math.sin(self.y / 30) * 0.8 + self.speed_x  # Sway motion
        return self.y - self.radius > screen_height

    def contains(self, point):
        # Distance formula for click collision detection
        dist = math.hypot(self.x - point.x(), self.y - point.y())
        return dist <= self.radius

class DesktopBubbles(QWidget):
    def __init__(self):
        super().__init__()
        
        # Set up frameless, transparent, always-on-bottom overlay
        self.setWindowFlags(
            Qt.WindowType.FramelessWindowHint |
            Qt.WindowType.WindowStaysOnBottomHint |
            Qt.WindowType.Tool
        )
        self.setAttribute(Qt.WidgetAttribute.WA_TranslucentBackground)
        self.setAttribute(Qt.WidgetAttribute.WA_NoSystemBackground)
        
        # Cover full desktop area
        screen = QApplication.primaryScreen().geometry()
        self.setGeometry(screen)

        self.bubbles = []
        
        # Main render loop (~60 FPS)
        self.timer = QTimer(self)
        self.timer.timeout.connect(self.update_game)
        self.timer.start(16)
        
        # Spawn timer
        self.spawn_timer = QTimer(self)
        self.spawn_timer.timeout.connect(self.spawn_bubble)
        self.spawn_timer.start(600)

    def spawn_bubble(self):
        if len(self.bubbles) < 30:
            self.bubbles.append(Bubble(self.width()))

    def update_game(self):
        # Move bubbles and remove off-screen ones
        self.bubbles = [b for b in self.bubbles if not b.update(self.height())]
        self.update()  # Trigger paintEvent

    def paintEvent(self, event):
        painter = QPainter(self)
        painter.setRenderHint(QPainter.RenderHint.Antialiasing)

        for b in self.bubbles:
            # Draw bubble body
            painter.setBrush(QBrush(b.color))
            painter.setPen(QPen(b.border_color, 2))
            painter.drawEllipse(QPointF(b.x, b.y), b.radius, b.radius)
            
            # Draw realistic shine highlight
            painter.setBrush(QBrush(QColor(255, 255, 255, 180)))
            painter.setPen(Qt.PenStyle.NoPen)
            shine_radius = b.radius * 0.25
            shine_x = b.x - b.radius * 0.35
            shine_y = b.y - b.radius * 0.35
            painter.drawEllipse(QPointF(shine_x, shine_y), shine_radius, shine_radius)

    def mousePressEvent(self, event):
        pos = event.position()
        # Pop bubbles on click (check top-most first)
        for b in reversed(self.bubbles):
            if b.contains(pos):
                self.bubbles.remove(b)
                break

if __name__ == "__main__":
    app = QApplication(sys.argv)
    window = DesktopBubbles()
    window.show()
    sys.exit(app.exec())
