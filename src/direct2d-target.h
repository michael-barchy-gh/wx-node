#pragma once

// Included by graphicsd2d.cpp of wxWidgets: see cmake/patch-direct2d.cmake.
// Draws in memory, from a copy of the DC, then copies the result to the DC once the context is destroyed. The target
// which wxWidgets uses for a DC takes more than 10 ms each time, even for a tiny window.
class wxNodeMemoryTargetHolder : public wxD2DRenderTargetResourceHolder {
public:
    wxNodeMemoryTargetHolder(ID2D1Factory* factory, HDC hdc) : m_factory(factory), m_hdc(hdc) {}

    ~wxNodeMemoryTargetHolder() override {
        if (m_isReady) CopyPixels(false);
        if (m_memory) {
            ::SelectObject(m_memory, m_previous);
            ::DeleteDC(m_memory);
        }
        if (m_dib) ::DeleteObject(m_dib);
    }

protected:
    void DoAcquireResource() override {
        RECT box;
        if (ERROR == ::GetClipBox(m_hdc, &box)) return;
        m_origin = {box.left, box.top};
        m_width = std::max<LONG>(1, box.right - box.left);
        m_height = std::max<LONG>(1, box.bottom - box.top);

        BITMAPINFO info = {};
        info.bmiHeader.biSize = sizeof(info.bmiHeader);
        info.bmiHeader.biWidth = m_width;
        info.bmiHeader.biHeight = -m_height;
        info.bmiHeader.biPlanes = 1;
        info.bmiHeader.biBitCount = 32;
        void* pixels = nullptr;
        m_dib = ::CreateDIBSection(m_hdc, &info, DIB_RGB_COLORS, &pixels, nullptr, 0);
        m_memory = ::CreateCompatibleDC(m_hdc);
        if (!m_dib || !m_memory) return;
        m_pixels = static_cast<BYTE*>(pixels);
        m_previous = ::SelectObject(m_memory, m_dib);

        HRESULT hr = wxWICImagingFactory()->CreateBitmap(
            m_width, m_height, GUID_WICPixelFormat32bppBGR, WICBitmapCacheOnLoad, &m_bitmap
        );
        if (FAILED(hr) || !CopyPixels(true)) return;
        wxCOMPtr<ID2D1RenderTarget> target;
        hr = m_factory->CreateWicBitmapRenderTarget(
            m_bitmap,
            D2D1::RenderTargetProperties(
                D2D1_RENDER_TARGET_TYPE_SOFTWARE, D2D1::PixelFormat(DXGI_FORMAT_B8G8R8A8_UNORM, D2D1_ALPHA_MODE_IGNORE)
            ),
            &target
        );
        if (FAILED(hr)) return;
        target->SetTransform(D2D1::Matrix3x2F::Translation(-box.left, -box.top));
        m_nativeResource = target;
        m_isReady = true;
    }

private:
    bool CopyPixels(bool fromDC) {
        const WICRect all = {0, 0, m_width, m_height};
        wxCOMPtr<IWICBitmapLock> lock;
        UINT stride = 0, size = 0;
        BYTE* data = nullptr;
        if (FAILED(m_bitmap->Lock(&all, fromDC ? WICBitmapLockWrite : WICBitmapLockRead, &lock))) return false;
        if (FAILED(lock->GetStride(&stride)) || FAILED(lock->GetDataPointer(&size, &data))) return false;
        if (fromDC) {
            ::BitBlt(m_memory, 0, 0, m_width, m_height, m_hdc, m_origin.x, m_origin.y, SRCCOPY);
            ::GdiFlush();
        }
        const size_t line = 4 * static_cast<size_t>(m_width);
        for (LONG y = 0; m_height > y; y++) {
            BYTE* const ours = m_pixels + y * line;
            BYTE* const theirs = data + y * static_cast<size_t>(stride);
            memcpy(fromDC ? theirs : ours, fromDC ? ours : theirs, line);
        }
        return fromDC || ::BitBlt(m_hdc, m_origin.x, m_origin.y, m_width, m_height, m_memory, 0, 0, SRCCOPY);
    }

    ID2D1Factory* m_factory;
    HDC m_hdc;
    HDC m_memory = nullptr;
    HBITMAP m_dib = nullptr;
    HGDIOBJ m_previous = nullptr;
    BYTE* m_pixels = nullptr;
    POINT m_origin = {};
    LONG m_width = 0;
    LONG m_height = 0;
    bool m_isReady = false;
    wxCOMPtr<IWICBitmap> m_bitmap;
};
