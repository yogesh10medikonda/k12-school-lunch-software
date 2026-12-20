
import { ImageResponse } from 'next/og';

// Open Graph image for LinkedIn, WhatsApp and other social platforms.
export const runtime = 'edge';

export const alt =
  'NutriKitchen OS - K-12 School Lunch Nutrition and Inventory Management';

export const size = {
  width: 1200,
  height: 630,
};

export const contentType = 'image/png';

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '65px 75px',
          background:
            'linear-gradient(135deg, #022c22 0%, #064e3b 55%, #065f46 100%)',
          color: '#ffffff',
          fontFamily: 'sans-serif',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <div
            style={{
              width: 58,
              height: 58,
              borderRadius: 16,
              background: '#a7f3d0',
              color: '#064e3b',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 34,
              fontWeight: 800,
            }}
          >
            N
          </div>
          <div style={{ fontSize: 27, fontWeight: 700 }}>
            NutriKitchen OS
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div
            style={{
              color: '#a7f3d0',
              fontSize: 21,
              fontWeight: 600,
              letterSpacing: 3,
            }}
          >
            SMART SCHOOL FOOD MANAGEMENT
          </div>

          <div
            style={{
              fontSize: 66,
              fontWeight: 800,
              lineHeight: 1.12,
              maxWidth: 950,
            }}
          >
            Healthier Meals. Smarter Kitchens.
          </div>

          <div
            style={{
              fontSize: 25,
              color: '#d1fae5',
              lineHeight: 1.5,
              maxWidth: 900,
            }}
          >
            Nutrition compliance, meal planning, inventory and food waste
            management — all in one platform.
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            borderTop: '1px solid #6ee7b7',
            paddingTop: 22,
            fontSize: 20,
            color: '#d1fae5',
          }}
        >
          <div>K-12 School Lunch Management</div>
          <div>www.nutrikitchen.cv</div>
        </div>
      </div>
    ),
    {
      ...size,
    }
  );
}
