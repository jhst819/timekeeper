const CHARACTER_ASSETS = {
      // 1) 정상 등교 캐릭터: 활짝 웃는 고양이 (첨부 이미지 기반 Base64 Data URI)

      // 2) 지각 등교 캐릭터: 눈물을 흘리며 우는 고양이 (첨부 이미지 기반 Base64 Data URI)

      // 3) 첨부 이미지를 그대로 재현한 고해상도 SVG 캐릭터 (정상 등교 - 활짝 웃는 회색·흰색 고양이)
      NORMAL_CAT_SVG: `
        <svg viewBox="0 0 220 180" class="w-full h-full select-none" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <clipPath id="faceClipNormal">
              <ellipse cx="110" cy="100" rx="68" ry="60" />
            </clipPath>
          </defs>
          <!-- 양쪽 귀 -->
          <path d="M 48 82 L 42 20 Q 42 14 49 17 L 95 46 Z" fill="#B5B1AA" stroke="#0F0F0F" stroke-width="8" stroke-linejoin="round"/>
          <path d="M 172 82 L 178 20 Q 178 14 171 17 L 125 46 Z" fill="#B5B1AA" stroke="#0F0F0F" stroke-width="8" stroke-linejoin="round"/>
          <!-- 얼굴 바탕 (회색 털 + 흰색 주둥이 영역) -->
          <g clip-path="url(#faceClipNormal)">
            <rect x="30" y="30" width="160" height="140" fill="#B5B1AA" />
            <path d="M 35 122 Q 75 122 110 80 Q 145 122 185 122 L 190 175 L 30 175 Z" fill="#FFFFFF" />
          </g>
          <!-- 얼굴 외곽선 -->
          <ellipse cx="110" cy="100" rx="68" ry="60" fill="none" stroke="#0F0F0F" stroke-width="8" />
          <!-- 반짝이는 동그란 눈 -->
          <circle cx="88" cy="88" r="6.5" fill="#0F0F0F" />
          <circle cx="132" cy="88" r="6.5" fill="#0F0F0F" />
          <!-- 분홍 코 -->
          <ellipse cx="110" cy="100" rx="9" ry="5.5" fill="#E9969F" />
          <!-- 활짝 웃는 입과 분홍 혀 -->
          <path d="M 94 114 Q 94 134 110 134 Q 126 134 126 114 Z" fill="#E3858F" stroke="#0F0F0F" stroke-width="5.5" stroke-linejoin="round" />
          <path d="M 85 111 Q 98 121 110 109 Q 122 121 135 111" fill="none" stroke="#0F0F0F" stroke-width="6.5" stroke-linecap="round" stroke-linejoin="round" />
          <!-- 양쪽 수염 -->
          <line x1="20" y1="103" x2="64" y2="108" stroke="#0F0F0F" stroke-width="6.5" stroke-linecap="round" />
          <line x1="20" y1="121" x2="64" y2="118" stroke="#0F0F0F" stroke-width="6.5" stroke-linecap="round" />
          <line x1="200" y1="103" x2="156" y2="108" stroke="#0F0F0F" stroke-width="6.5" stroke-linecap="round" />
          <line x1="200" y1="121" x2="156" y2="118" stroke="#0F0F0F" stroke-width="6.5" stroke-linecap="round" />
        </svg>
      `,

      // 4) 첨부 이미지를 그대로 재현한 고해상도 SVG 캐릭터 (지각 등교 - 눈물을 흘리며 우는 고양이)
      LATE_CAT_SVG: `
        <svg viewBox="0 0 220 180" class="w-full h-full select-none" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <clipPath id="faceClipLate">
              <ellipse cx="110" cy="100" rx="68" ry="60" />
            </clipPath>
          </defs>
          <!-- 양쪽 귀 -->
          <path d="M 48 82 L 42 20 Q 42 14 49 17 L 95 46 Z" fill="#B5B1AA" stroke="#0F0F0F" stroke-width="8" stroke-linejoin="round"/>
          <path d="M 172 82 L 178 20 Q 178 14 171 17 L 125 46 Z" fill="#B5B1AA" stroke="#0F0F0F" stroke-width="8" stroke-linejoin="round"/>
          <!-- 얼굴 바탕 (회색 털 + 흰색 주둥이 영역) -->
          <g clip-path="url(#faceClipLate)">
            <rect x="30" y="30" width="160" height="140" fill="#B5B1AA" />
            <path d="M 35 122 Q 75 122 110 80 Q 145 122 185 122 L 190 175 L 30 175 Z" fill="#FFFFFF" />
          </g>
          <!-- 얼굴 외곽선 -->
          <ellipse cx="110" cy="100" rx="68" ry="60" fill="none" stroke="#0F0F0F" stroke-width="8" />
          <!-- 찡그린 눈 (> <) -->
          <polyline points="80,81 94,88 80,95" fill="none" stroke="#231916" stroke-width="6.5" stroke-linecap="round" stroke-linejoin="round" />
          <polyline points="140,81 126,88 140,95" fill="none" stroke="#231916" stroke-width="6.5" stroke-linecap="round" stroke-linejoin="round" />
          <!-- 분홍 코 -->
          <ellipse cx="110" cy="101" rx="9" ry="5.5" fill="#E9969F" />
          <!-- 시무룩한 입 (ㅅ 모양) -->
          <path d="M 96 116 Q 106 116 110 109 Q 114 116 124 116" fill="none" stroke="#231916" stroke-width="6.5" stroke-linecap="round" stroke-linejoin="round" />
          <!-- 양쪽 수염 -->
          <line x1="20" y1="103" x2="64" y2="108" stroke="#0F0F0F" stroke-width="6.5" stroke-linecap="round" />
          <line x1="20" y1="121" x2="64" y2="118" stroke="#0F0F0F" stroke-width="6.5" stroke-linecap="round" />
          <line x1="200" y1="103" x2="156" y2="108" stroke="#0F0F0F" stroke-width="6.5" stroke-linecap="round" />
          <line x1="200" y1="121" x2="156" y2="118" stroke="#0F0F0F" stroke-width="6.5" stroke-linecap="round" />
          <!-- 뚝뚝 떨어지는 하늘색 눈물 방울 -->
          <path d="M 73 99 C 66 112 64 124 73 124 C 82 124 80 112 73 99 Z" fill="#77C9E8" stroke="#231916" stroke-width="5.5" stroke-linejoin="round" />
          <path d="M 147 99 C 140 112 138 124 147 124 C 156 124 154 112 147 99 Z" fill="#77C9E8" stroke="#231916" stroke-width="5.5" stroke-linejoin="round" />
        </svg>
      `
    };
