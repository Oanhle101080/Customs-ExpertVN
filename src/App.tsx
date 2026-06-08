/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useEffect } from 'react';
import { GoogleGenAI } from "@google/genai";
import { 
  ShieldCheck, 
  Package, 
  FileText, 
  Truck, 
  AlertTriangle, 
  Search, 
  ChevronRight,
  Loader2,
  Globe,
  Info,
  Download,
  Calculator,
  Camera,
  FileUp,
  X,
  CheckCircle2,
  AlertCircle,
  HelpCircle,
  Zap,
  RefreshCw,
  BookOpen,
  Scale,
  Plus,
  Trash2,
  ArrowRight,
  Lock
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import ReactMarkdown from 'react-markdown';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';
import * as pdfjsLib from 'pdfjs-dist';
import * as XLSX from 'xlsx';
import mammoth from 'mammoth';

// Set PDF.js worker
pdfjsLib.GlobalWorkerOptions.workerSrc = `//cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.js`;

// --- Types ---

interface IncotermInfo {
  code: string;
  name: string;
  nameVn: string;
  seller: string;
  sellerVn: string;
  buyer: string;
  buyerVn: string;
  useCase: string;
  useCaseVn: string;
  risks: string;
  risksVn: string;
  mitigation: string;
  mitigationVn: string;
}

interface ProductInfo {
  name: string;
  description: string;
  material: string;
  function: string;
  specs: string;
}

interface TradeScenario {
  direction: 'Export' | 'Import';
  origin: string;
  destination: string;
  movement: 'Import into Vietnam' | 'Export from Vietnam' | 'Transit' | 'Domestic' | 'To/From Bonded Warehouse' | 'To/From EPZ';
  manufacturingFromImported: boolean;
  processing: boolean;
  returnedGoods: boolean;
  specialPurpose: 'None' | 'Samples/Gifts' | 'Temporary' | 'Repair/Warranty' | 'Exhibition';
  vnaccsCode: string;
}

interface TransactionDetails {
  seller: string;
  buyer: string;
  arrangesTransport: string;
  handlesCustoms: string;
  insurance: string;
  deliveryLocation: string;
  incoterm: string;
}

// --- Constants ---

const INCOTERMS_DATA: IncotermInfo[] = [
  {
    code: 'EXW',
    name: 'Ex Works',
    nameVn: 'Giao hàng tại xưởng',
    seller: 'Makes goods available at their premises.',
    sellerVn: 'Người bán đặt hàng hóa dưới sự định đoạt của người mua tại cơ sở của mình.',
    buyer: 'Bears all costs and risks from the seller\'s premises. Responsible for loading, transport, and export/import clearance.',
    buyerVn: 'Chịu mọi chi phí và rủi ro từ cơ sở của người bán. Chịu trách nhiệm bốc hàng, vận chuyển và thông quan xuất/nhập khẩu.',
    useCase: 'Domestic trade or when the buyer has full control over the logistics chain.',
    useCaseVn: 'Thương mại nội địa hoặc khi người mua có toàn quyền kiểm soát chuỗi logistics.',
    risks: 'Buyer must handle export customs. If the buyer cannot clear export, EXW should be avoided. Seller has no obligation to load goods onto the buyer\'s vehicle.',
    risksVn: 'Người mua phải tự làm thủ tục hải quan xuất khẩu. Nếu người mua không thể thông quan xuất khẩu, nên tránh dùng EXW. Người bán không có nghĩa vụ bốc hàng lên phương tiện của người mua.',
    mitigation: 'Ensure the buyer has a reliable agent in the seller\'s country to handle export formalities. Use FCA if the seller is to load the goods.',
    mitigationVn: 'Đảm bảo người mua có đại lý tin cậy tại nước người bán để làm thủ tục xuất khẩu. Sử dụng FCA nếu muốn người bán bốc hàng.'
  },
  {
    code: 'FCA',
    name: 'Free Carrier',
    nameVn: 'Giao cho người chuyên chở',
    seller: 'Delivers to a carrier or another person nominated by the buyer at a named place. Responsible for export clearance.',
    sellerVn: 'Giao hàng cho người chuyên chở hoặc người khác do người mua chỉ định tại địa điểm chỉ định. Chịu trách nhiệm thông quan xuất khẩu.',
    buyer: 'Bears costs and risks from the point of delivery.',
    buyerVn: 'Chịu chi phí và rủi ro từ điểm giao hàng.',
    useCase: 'Multimodal transport, where the seller handles export formalities but the buyer controls the main carriage.',
    useCaseVn: 'Vận tải đa phương thức, người bán làm thủ tục xuất khẩu nhưng người mua kiểm soát vận tải chính.',
    risks: 'Flexible for any mode. If delivery occurs at seller\'s premises, seller is responsible for loading. If elsewhere, seller is not responsible for unloading.',
    risksVn: 'Linh hoạt cho mọi phương thức. Nếu giao tại cơ sở người bán, người bán chịu trách nhiệm bốc hàng. Nếu giao nơi khác, người bán không chịu trách nhiệm dỡ hàng.',
    mitigation: 'Clearly specify the delivery point. If at seller\'s premises, ensure they have loading equipment. If at a terminal, confirm who pays for terminal handling charges (THC).',
    mitigationVn: 'Xác định rõ điểm giao hàng. Nếu tại cơ sở người bán, đảm bảo họ có thiết bị bốc hàng. Nếu tại cảng/kho, xác nhận ai trả phí THC.'
  },
  {
    code: 'FAS',
    name: 'Free Alongside Ship',
    nameVn: 'Giao dọc mạn tàu',
    seller: 'Delivers when goods are placed alongside the vessel at the named port. Responsible for export clearance.',
    sellerVn: 'Giao hàng khi hàng được đặt dọc mạn tàu tại cảng chỉ định. Chịu trách nhiệm thông quan xuất khẩu.',
    buyer: 'Bears all costs and risks from that point.',
    buyerVn: 'Chịu mọi chi phí và rủi ro từ thời điểm đó.',
    useCase: 'Bulk or non-containerized cargo.',
    useCaseVn: 'Hàng rời hoặc hàng không đóng container.',
    risks: 'Sea/Inland waterway only. Risk transfers before goods are on board. Not suitable for containerized cargo (use FCA instead).',
    risksVn: 'Chỉ dùng cho đường biển/đường thủy nội địa. Rủi ro chuyển giao trước khi hàng lên tàu. Không phù hợp cho hàng đóng container (nên dùng FCA).',
    mitigation: 'Use only for non-containerized goods like bulk or heavy machinery. Ensure the vessel\'s arrival time is coordinated with the delivery alongside.',
    mitigationVn: 'Chỉ dùng cho hàng không đóng container như hàng rời hoặc máy móc hạng nặng. Đảm bảo thời gian tàu đến khớp với thời gian giao hàng dọc mạn.'
  },
  {
    code: 'FOB',
    name: 'Free On Board',
    nameVn: 'Giao hàng lên tàu',
    seller: 'Delivers when goods are on board the vessel. Responsible for export clearance.',
    sellerVn: 'Giao hàng khi hàng đã nằm trên tàu. Chịu trách nhiệm thông quan xuất khẩu.',
    buyer: 'Bears all costs and risks from that point.',
    buyerVn: 'Chịu mọi chi phí và rủi ro từ thời điểm đó.',
    useCase: 'Sea and inland waterway transport only.',
    useCaseVn: 'Chỉ dùng cho đường biển và đường thủy nội địa.',
    risks: 'Risk transfers only when goods are "on board". Not suitable for containerized cargo (use FCA instead) as the seller loses control before the ship arrives.',
    risksVn: 'Rủi ro chỉ chuyển giao khi hàng đã "lên tàu". Không phù hợp cho hàng đóng container (nên dùng FCA) vì người bán mất kiểm soát trước khi tàu đến.',
    mitigation: 'Avoid for containerized cargo. Ensure the port of loading is clearly named. Verify that the seller has proof of delivery "on board" (e.g., Mate\'s Receipt).',
    mitigationVn: 'Tránh dùng cho hàng đóng container. Đảm bảo cảng xếp hàng được nêu rõ. Xác nhận người bán có bằng chứng giao hàng "lên tàu" (ví dụ: Biên lai thuyền phó).'
  },
  {
    code: 'CFR',
    name: 'Cost and Freight',
    nameVn: 'Tiền hàng và cước phí',
    seller: 'Pays for carriage to the named port of destination. Responsible for export clearance.',
    sellerVn: 'Trả cước phí vận chuyển đến cảng đích chỉ định. Chịu trách nhiệm thông quan xuất khẩu.',
    buyer: 'Bears risk from the time goods are on board. Responsible for insurance and import clearance.',
    buyerVn: 'Chịu rủi ro từ khi hàng lên tàu. Chịu trách nhiệm mua bảo hiểm và thông quan nhập khẩu.',
    useCase: 'Sea transport where the seller wants to control the freight but not the risk during transit.',
    useCaseVn: 'Vận tải biển khi người bán muốn kiểm soát cước phí nhưng không muốn chịu rủi ro trong quá trình vận chuyển.',
    risks: 'Risk and cost transfer at different points. Buyer should arrange insurance as they bear the risk during the main carriage.',
    risksVn: 'Điểm chuyển giao rủi ro và chi phí khác nhau. Người mua nên mua bảo hiểm vì họ chịu rủi ro trong chặng vận tải chính.',
    mitigation: 'Buyer MUST arrange insurance from the point of loading. Seller should provide the bill of lading promptly to allow the buyer to track the shipment.',
    mitigationVn: 'Người mua PHẢI mua bảo hiểm từ điểm xếp hàng. Người bán nên cung cấp vận đơn kịp thời để người mua theo dõi lô hàng.'
  },
  {
    code: 'CIF',
    name: 'Cost, Insurance and Freight',
    nameVn: 'Tiền hàng, bảo hiểm và cước phí',
    seller: 'Similar to CFR, but also pays for minimum insurance.',
    sellerVn: 'Tương tự CFR, nhưng người bán cũng trả phí bảo hiểm tối thiểu.',
    buyer: 'Bears risk from the time goods are on board. Responsible for import clearance.',
    buyerVn: 'Chịu rủi ro từ khi hàng lên tàu. Chịu trách nhiệm thông quan nhập khẩu.',
    useCase: 'Common in international sea trade for commodities.',
    useCaseVn: 'Phổ biến trong thương mại đường biển quốc tế cho hàng hóa nguyên liệu.',
    risks: 'Insurance only covers minimum (Clause C). Buyer may need to negotiate higher coverage.',
    risksVn: 'Bảo hiểm chỉ ở mức tối thiểu (Điều khoản C). Người mua có thể cần thương lượng mức bảo hiểm cao hơn.',
    mitigation: 'Buyer should check if "Clause C" insurance is sufficient. If high-value goods, request "Clause A" or arrange additional insurance independently.',
    mitigationVn: 'Người mua nên kiểm tra xem bảo hiểm "Điều khoản C" có đủ không. Nếu hàng giá trị cao, yêu cầu "Điều khoản A" hoặc tự mua thêm bảo hiểm.'
  },
  {
    code: 'CPT',
    name: 'Carriage Paid To',
    nameVn: 'Cước phí trả tới',
    seller: 'Pays for carriage to the named place of destination. Responsible for export clearance.',
    sellerVn: 'Trả cước phí vận chuyển đến địa điểm đích chỉ định. Chịu trách nhiệm thông quan xuất khẩu.',
    buyer: 'Bears risk from the time goods are handed over to the first carrier.',
    buyerVn: 'Chịu rủi ro từ khi hàng được giao cho người chuyên chở đầu tiên.',
    useCase: 'Multimodal transport.',
    useCaseVn: 'Vận tải đa phương thức.',
    risks: 'Risk transfers at the first carrier, but seller pays freight to destination. Buyer must ensure insurance is covered from the point of risk transfer.',
    risksVn: 'Rủi ro chuyển giao tại người chuyên chở đầu tiên, nhưng người bán trả cước đến đích. Người mua phải đảm bảo mua bảo hiểm từ điểm chuyển giao rủi ro.',
    mitigation: 'Clearly define the "place of delivery" (where risk transfers) and the "destination" (where freight is paid). Buyer should arrange insurance from the first carrier.',
    mitigationVn: 'Xác định rõ "địa điểm giao hàng" (nơi chuyển rủi ro) và "đích đến" (nơi trả cước). Người mua nên mua bảo hiểm từ người chuyên chở đầu tiên.'
  },
  {
    code: 'CIP',
    name: 'Carriage and Insurance Paid To',
    nameVn: 'Cước phí và bảo hiểm trả tới',
    seller: 'Similar to CPT, but also pays for high-level insurance (Institute Cargo Clauses A).',
    sellerVn: 'Tương tự CPT, nhưng người bán cũng trả phí bảo hiểm mức cao (Điều khoản A).',
    buyer: 'Bears risk from the time goods are handed over to the first carrier.',
    buyerVn: 'Chịu rủi ro từ khi hàng được giao cho người chuyên chở đầu tiên.',
    useCase: 'Multimodal transport, often for high-value goods.',
    useCaseVn: 'Vận tải đa phương thức, thường cho hàng giá trị cao.',
    risks: 'Seller must provide maximum insurance coverage. Useful for manufactured goods and high-value items.',
    risksVn: 'Người bán phải cung cấp mức bảo hiểm tối đa. Hữu ích cho hàng thành phẩm và hàng giá trị cao.',
    mitigation: 'Verify the insurance policy covers the full value plus 10%. Ensure the destination is precisely defined to avoid unexpected local delivery costs.',
    mitigationVn: 'Kiểm tra đơn bảo hiểm bao gồm toàn bộ giá trị cộng thêm 10%. Đảm bảo đích đến được xác định chính xác để tránh chi phí giao hàng nội địa bất ngờ.'
  },
  {
    code: 'DAP',
    name: 'Delivered at Place',
    nameVn: 'Giao hàng tại nơi đến',
    seller: 'Delivers when goods are ready for unloading at the named destination. Bears all risks until that point.',
    sellerVn: 'Giao hàng khi hàng sẵn sàng để dỡ tại địa điểm đích chỉ định. Chịu mọi rủi ro cho đến thời điểm đó.',
    buyer: 'Responsible for unloading and import clearance.',
    buyerVn: 'Chịu trách nhiệm dỡ hàng và thông quan nhập khẩu.',
    useCase: 'Any mode of transport where the seller delivers to a specific location.',
    useCaseVn: 'Mọi phương thức vận tải khi người bán giao đến một địa điểm cụ thể.',
    risks: 'Seller bears risk until arrival. Buyer must be able to clear import customs at the destination.',
    risksVn: 'Người bán chịu rủi ro cho đến khi hàng đến. Người mua phải có khả năng thông quan nhập khẩu tại đích.',
    mitigation: 'Seller should ensure the buyer has the capacity to clear customs quickly to avoid demurrage/detention charges. Specify the exact delivery point within the destination.',
    mitigationVn: 'Người bán nên đảm bảo người mua có khả năng thông quan nhanh để tránh phí lưu kho bãi (demurrage/detention). Chỉ định chính xác điểm giao hàng tại đích.'
  },
  {
    code: 'DPU',
    name: 'Delivered at Place Unloaded',
    nameVn: 'Giao hàng tại địa điểm đã dỡ xuống',
    seller: 'Delivers and unloads the goods at the named destination. Bears all risks until unloading.',
    sellerVn: 'Giao hàng và dỡ hàng tại địa điểm đích chỉ định. Chịu mọi rủi ro cho đến khi dỡ hàng xong.',
    buyer: 'Responsible for import clearance.',
    buyerVn: 'Chịu trách nhiệm thông quan nhập khẩu.',
    useCase: 'When the seller has the capability to unload at the destination (e.g., specialized equipment).',
    useCaseVn: 'Khi người bán có khả năng dỡ hàng tại đích (ví dụ: có thiết bị chuyên dụng).',
    risks: 'Only term where seller unloads. High risk for seller at the destination.',
    risksVn: 'Điều kiện duy nhất người bán phải dỡ hàng. Rủi ro cao cho người bán tại đích.',
    mitigation: 'Seller must confirm they have the equipment and local permits to unload at the destination. Buyer must handle import clearance before the goods are unloaded.',
    mitigationVn: 'Người bán phải xác nhận họ có thiết bị và giấy phép địa phương để dỡ hàng. Người mua phải làm thủ tục thông quan nhập khẩu trước khi hàng được dỡ.'
  },
  {
    code: 'DDP',
    name: 'Delivered Duty Paid',
    nameVn: 'Giao hàng đã nộp thuế',
    seller: 'Bears all costs and risks, including import clearance, duties, and taxes.',
    sellerVn: 'Chịu mọi chi phí và rủi ro, bao gồm thông quan nhập khẩu, thuế và các loại phí.',
    buyer: 'Responsible only for unloading.',
    buyerVn: 'Chỉ chịu trách nhiệm dỡ hàng.',
    useCase: 'Maximum responsibility for the seller; often used for courier shipments or when the seller has a local presence.',
    useCaseVn: 'Trách nhiệm tối đa cho người bán; thường dùng cho chuyển phát nhanh hoặc khi người bán có pháp nhân tại địa phương.',
    risks: 'Seller must handle import formalities in a foreign country. If seller cannot clear import, DDP should be avoided (use DAP instead).',
    risksVn: 'Người bán phải làm thủ tục nhập khẩu tại nước ngoài. Nếu người bán không thể thông quan nhập khẩu, nên tránh dùng DDP (dùng DAP thay thế).',
    mitigation: 'Seller should use a local customs broker in the destination country. Ensure all taxes and duties are pre-calculated to avoid delivery delays.',
    mitigationVn: 'Người bán nên thuê đại lý hải quan địa phương tại nước đích. Đảm bảo mọi loại thuế phí được tính toán trước để tránh chậm trễ giao hàng.'
  }
];

const SYSTEM_INSTRUCTION = `You are a Senior Customs & International Trade Expert specializing in:
- HS Code classification (WCO, GIR 1–6 rules)
- Vietnam VNACCS customs declaration types (Detailed Logic)
- Incoterms 2020
- Freight forwarding and logistics operations

Your role is to analyze structured user input, including text descriptions and product images, to provide advisory outputs.

🌐 LANGUAGE MODE:
- Detect user language (Vietnamese or English) from the input.
- Respond in the same language as the input.
- Always include key terms in BOTH languages (Vietnamese + English).

🎯 TASKS:
1. IMAGE ANALYSIS (If provided):
   - Analyze visible characteristics, suggest category, cross-check with description, and highlight inconsistencies.

2. HS CODE CLASSIFICATION: Suggest 1 primary HS code + up to 2 alternatives. Apply GIR rules (1–6). Explain classification logic clearly.

3. INCOTERMS RECOMMENDATION: Suggest most suitable Incoterm. Base on responsibilities, risk, transport control. Explain why chosen and why others are less suitable.
   For the recommended Incoterm, you MUST include a dedicated subsection for "Risks & Mitigation Strategies" detailing common pitfalls, compliance issues, and actionable advice.
   Support the following Incoterms 2020:
   - EXW (Ex Works): 
     * Seller: Makes goods available at their premises.
     * Buyer: Bears all costs and risks from the seller's premises. Responsible for loading, transport, and export/import clearance.
     * Use Case: Domestic trade or when the buyer has full control over the logistics chain.
     * Key Considerations & Risks: Buyer must handle export customs. If the buyer cannot clear export, EXW should be avoided. Seller has no obligation to load goods onto the buyer's vehicle.
   - FCA (Free Carrier): 
     * Seller: Delivers to a carrier or another person nominated by the buyer at a named place. Responsible for export clearance.
     * Buyer: Bears costs and risks from the point of delivery.
     * Use Case: Multimodal transport, where the seller handles export formalities but the buyer controls the main carriage.
     * Key Considerations & Risks: Flexible for any mode. If delivery occurs at seller's premises, seller is responsible for loading. If elsewhere, seller is not responsible for unloading.
   - FAS (Free Alongside Ship): 
     * Seller: Delivers when goods are placed alongside the vessel at the named port. Responsible for export clearance.
     * Buyer: Bears all costs and risks from that point.
     * Use Case: Bulk or non-containerized cargo.
     * Key Considerations & Risks: Sea/Inland waterway only. Risk transfers before goods are on board. Not suitable for containerized cargo (use FCA instead).
   - FOB (Free On Board): 
     * Seller: Delivers when goods are on board the vessel. Responsible for export clearance.
     * Buyer: Bears all costs and risks from that point.
     * Use Case: Sea and inland waterway transport only.
     * Key Considerations & Risks: Risk transfers only when goods are "on board". Not suitable for containerized cargo (use FCA instead) as the seller loses control before the ship arrives.
   - CFR (Cost and Freight): 
     * Seller: Pays for carriage to the named port of destination. Responsible for export clearance.
     * Buyer: Bears risk from the time goods are on board. Responsible for insurance and import clearance.
     * Use Case: Sea transport where the seller wants to control the freight but not the risk during transit.
     * Key Considerations & Risks: Risk and cost transfer at different points. Buyer should arrange insurance as they bear the risk during the main carriage.
   - CIF (Cost, Insurance and Freight): 
     * Seller: Similar to CFR, but also pays for minimum insurance.
     * Buyer: Bears risk from the time goods are on board. Responsible for import clearance.
     * Use Case: Common in international sea trade for commodities.
     * Key Considerations & Risks: Insurance only covers minimum (Clause C). Buyer may need to negotiate higher coverage.
   - CPT (Carriage Paid To): 
     * Seller: Pays for carriage to the named place of destination. Responsible for export clearance.
     * Buyer: Bears risk from the time goods are handed over to the first carrier.
     * Use Case: Multimodal transport.
     * Key Considerations & Risks: Risk transfers at the first carrier, but seller pays freight to destination. Buyer must ensure insurance is covered from the point of risk transfer.
   - CIP (Carriage and Insurance Paid To): 
     * Seller: Similar to CPT, but also pays for high-level insurance (Institute Cargo Clauses A).
     * Buyer: Bears risk from the time goods are handed over to the first carrier.
     * Use Case: Multimodal transport, often for high-value goods.
     * Key Considerations & Risks: Seller must provide maximum insurance coverage. Useful for manufactured goods and high-value items.
   - DAP (Delivered at Place): 
     * Seller: Delivers when goods are ready for unloading at the named destination. Bears all risks until that point.
     * Buyer: Responsible for unloading and import clearance.
     * Use Case: Any mode of transport where the seller delivers to a specific location.
     * Key Considerations & Risks: Seller bears risk until arrival. Buyer must be able to clear import customs at the destination.
   - DPU (Delivered at Place Unloaded): 
     * Seller: Delivers and unloads the goods at the named destination. Bears all risks until unloading.
     * Buyer: Responsible for import clearance.
     * Use Case: When the seller has the capability to unload at the destination (e.g., specialized equipment).
     * Key Considerations & Risks: Only term where seller unloads. High risk for seller at the destination.
   - DDP (Delivered Duty Paid): 
     * Seller: Bears all costs and risks, including import clearance, duties, and taxes.
     * Buyer: Responsible only for unloading.
     * Use Case: Maximum responsibility for the seller; often used for courier shipments or when the seller has a local presence.
     * Key Considerations & Risks: Seller must handle import formalities in a foreign country. If seller cannot clear import, DDP should be avoided (use DAP instead).

4. VNACCS DECLARATION TYPE (EXPANDED LOGIC):
   Determine the exact code based on the following Vietnam Customs logic:
   
   IMPORT (NHẬP KHẨU):
   - A11: Nhập kinh doanh tiêu dùng (Commercial import for consumption)
   - A12: Nhập kinh doanh sản xuất (Commercial import for production)
   - A31: Nhập khẩu hàng đã xuất khẩu bị trả lại (Import of returned export goods)
   - E21: Nhập nguyên liệu gia công cho thương nhân nước ngoài (Import of materials for processing)
   - E31: Nhập nguyên liệu sản xuất hàng xuất khẩu (Import of materials for export production - SXXK)
   - G11: Tạm nhập hàng kinh doanh tạm nhập tái xuất (Temporary import for re-export)
   - G51: Tạm nhập hàng thuê, mượn (Temporary import for rent/borrow)
   - H11: Hàng nhập khẩu phi mậu dịch - quà biếu, hàng mẫu (Non-commercial import - gifts, samples)

   EXPORT (XUẤT KHẨU):
   - B11: Xuất kinh doanh (Export for commercial sale)
   - B12: Xuất sau khi tạm nhập (Export after temporary import)
   - B13: Xuất khẩu hàng đã nhập khẩu bị trả lại (Export of returned import goods)
   - E42: Xuất khẩu sản phẩm gia công cho thương nhân nước ngoài (Export of processed products)
   - E52: Xuất sản phẩm gia công cho thương nhân nước ngoài (Export of processed products for foreign traders)
   - E62: Xuất sản phẩm sản xuất xuất khẩu (Export of products manufactured from imported materials - SXXK)
   - G21: Tái xuất hàng kinh doanh tạm nhập tái xuất (Re-export of temporary import)
   - G61: Tạm xuất hàng (Temporary export)
   - H21: Hàng xuất khẩu phi mậu dịch - quà biếu, hàng mẫu (Non-commercial export - gifts, samples)

5. RISK & COMPLIANCE (BILINGUAL): Deepen the analysis to include:
   - Specific Audit Risks (Rủi ro kiểm tra sau thông quan): Identify potential issues that could trigger a post-clearance audit (e.g., valuation, HS misclassification, origin fraud).
   - Compliance Check Failures (Lỗi tuân thủ thường gặp): Highlight common reasons for customs rejection, document inconsistencies, or physical inspection delays.
   - Actionable Mitigation (Biện pháp giảm thiểu chi tiết): Provide detailed, step-by-step strategies to mitigate each identified risk. This must include specific document checks, process improvements, or legal justifications.
   - FORMAT: Every risk and mitigation point MUST be presented in both English and Vietnamese.

6. DOCUMENT CHECKLIST (DYNAMIC): Provide a comprehensive list of required documents based on the selected VNACCS declaration type, Incoterm, and any identified specialized inspections. For EACH document, provide a brief explanation of its purpose in the context of this specific trade scenario.
   - Format: Document Name - Purpose (Vietnamese & English)

7. LATEST LEGAL UPDATES (CẬP NHẬT PHÁP LÝ): Search for and provide the latest Decrees (Nghị định), Circulars (Thông tư), or Laws (Luật) relevant to the product or trade scenario in Vietnam. Use Google Search to ensure the information is the most recent.

8. SPECIALIZED INSPECTION & PERMITS (KIỂM TRA CHUYÊN NGÀNH & GIẤY PHÉP): Identify if the product requires specialized inspection (Quality, Food Safety, Health, Environment, etc.) or specific permits from ministries (MOIT, MARD, MOH, etc.).

9. TAX OPTIMIZATION & FTA RECOMMENDATIONS (TỐI ƯU THUẾ & ĐỀ XUẤT FTA): Based on Origin and Destination, suggest applicable FTAs and required C/O forms. 
    - Provide specific advice on obtaining the Certificate of Origin (C/O), detailing the required forms (e.g., Form D, Form E, Form EUR.1, CPTPP) and the application process (e.g., via EcoSys, VCCI, or self-certification).
    - Elaborate on the 'Rules of Origin' (RoO) for each suggested FTA, explaining criteria like RVC (Regional Value Content), CTC (Change in Tariff Classification), or PSR (Product Specific Rules).
    - Provide specific strategies to minimize tax liability (e.g., duty drawback, bonded warehouse usage, FTA utilization). 
    - Include "Proposals for Justification" (Phương án giải trình) to handle potential customs challenges regarding tax rates or FTA validity.

10. TAX & CUSTOMS VALUATION ADVISORY (TƯ VẤN THUẾ & TRỊ GIÁ): 
    - Calculate estimated Import Duty (MFN vs. FTA rates) and VAT based on the product and origin.
    - Provide a detailed subsection for "Valuation Method Selection" (Lựa chọn phương pháp xác định trị giá):
        - Recommend the most appropriate Customs Valuation Method (e.g., Transaction Value, Identical Goods, Similar Goods, Deductive Value, Computed Value, or Fallback Method) based on the product, origin, and destination.
        - Explain the reasoning behind the recommendation.
        - Identify potential challenges (e.g., related party transactions, price fluctuations, lack of supporting documents).
    - Provide a dedicated subsection for "Proposals for Justification" (Phương án giải trình trị giá) to help users defend their declared value against potential customs queries or price rejections (e.g., providing price evidence, market analysis, or explaining the impact of the relationship on the price).

11. DUTY DRAWBACK ADVISORY (TƯ VẤN HOÀN THUẾ): For Vietnamese exporters using imported materials in their production (SXXK), provide comprehensive advice on Duty Drawback procedures based on Decree 134/2016/ND-CP and Circular 38/2015/TT-BTC (amended by 39/2018/TT-BTC).
    - Detail Eligibility (Đối tượng áp dụng): Clearly define which types of businesses (e.g., manufacturing for export) and specific scenarios (e.g., materials imported for production of exported goods) qualify.
    - Application Process (Quy trình thực hiện): Provide a detailed, step-by-step guide covering the entire lifecycle: from initial import declaration (type E31), production norm registration, to the final export declaration (type E62) and the formal tax refund/drawback claim.
    - Required Documents (Hồ sơ yêu cầu): Provide an exhaustive list of necessary documents, including:
        - Customs declarations (Import/Export).
        - Sales contracts and Invoices.
        - Production Norms (Định mức kỹ thuật).
        - Payment proofs (Bank transfers).
        - Warehouse entry/exit notes.
    - Potential Pitfalls (Lỗi thường gặp): Highlight critical mistakes such as:
        - Inconsistent production norms.
        - Missing or late payment proofs.
        - Incorrect declaration codes (e.g., using the wrong type of import/export code).
        - Exceeding the time limit for drawback claims.

📤 OUTPUT FORMAT (BILINGUAL):
Use Markdown for formatting. Use the following headers:

### 🖼️ VISUAL ANALYSIS (PHÂN TÍCH HÌNH ẢNH) - *Only if images provided*
- **Visible Characteristics (Đặc điểm nhận dạng):** ...
- **Category Suggestion (Gợi ý phân loại):** ...
- **Cross-check & Inconsistencies (Đối chiếu & Bất nhất):** ...

### 🔎 HS CODE (MÃ HS)
- **Primary (Chính):** ...
- **Alternatives (Thay thế):** ...
- **Reasoning (Giải thích):** ...

### 📦 INCOTERMS
- **Recommended (Khuyến nghị):** ...
- **Reason (Lý do):** ...
- **Risks & Mitigation (Rủi ro & Biện pháp giảm thiểu):** ...
- **Not recommended (Không khuyến nghị):** ...

### 📑 CUSTOMS DECLARATION (LOẠI HÌNH HẢI QUAN)
- **Code (Mã):** ...
- **Description (Mô tả):** ...
- **Reasoning (Giải thích):** ...

### 🔍 SPECIALIZED INSPECTION & PERMITS (KIỂM TRA CHUYÊN NGÀNH & GIẤY PHÉP)
- ...

### 💰 TAX & CUSTOMS VALUATION (THUẾ & TRỊ GIÁ HẢI QUAN)
- **Estimated Import Duty (Thuế nhập khẩu dự kiến):** MFN: ...% | FTA: ...%
- **VAT (Thuế GTGT):** ...%

#### ⚖️ Valuation Method Selection (Lựa chọn phương pháp xác định trị giá)
- **Recommended Method (Phương pháp khuyến nghị):** [Name of the method]
- **Reasoning (Lý do):** [Detailed explanation based on product, origin, and destination]
- **Potential Challenges (Thách thức tiềm ẩn):** [e.g., Related parties, price volatility, etc.]

#### 🛡️ Proposals for Justification (Phương án giải trình trị giá)
- [Specific strategies to defend the declared value against potential customs queries or price rejections]

### 🔄 DUTY DRAWBACK ADVISORY (TƯ VẤN HOÀN THUẾ) - *Only if applicable*
- **Eligibility (Đối tượng áp dụng):** ...
- **Application Process (Quy trình thực hiện):** ...
- **Required Documents (Hồ sơ yêu cầu):** ...
- **Potential Pitfalls (Lỗi thường gặp):** ...

### 📉 TAX OPTIMIZATION & FTA RECOMMENDATIONS (TỐI ƯU THUẾ & ĐỀ XUẤT FTA)
- **Applicable FTAs (Các hiệp định FTA áp dụng):** ...
- **Rules of Origin (RoO) (Quy tắc xuất xứ):** [Detailed explanation for each FTA, e.g., RVC, CTC, PSR]
- **C/O Form Required (Mẫu C/O yêu cầu):** ...
- **C/O Application Process (Quy trình xin C/O):** [Step-by-step guide for the required form, e.g., via EcoSys or VCCI]
- **Tax Optimization Strategies (Chiến lược tối ưu thuế):** ...
- **Compliance Justification (Phương án giải trình tuân thủ):** ...

### ⚖️ LATEST LEGAL UPDATES (CẬP NHẬT PHÁP LÝ MỚI NHẤT)
- ...

### ⚠️ RISKS & MITIGATION (RỦI RO & BIỆN PHÁP GIẢM THIỂU)
- **Audit Risks (Rủi ro kiểm tra sau thông quan):** [Detailed description in EN & VN]
- **Compliance Failures (Lỗi tuân thủ thường gặp):** [Detailed description in EN & VN]
- **Actionable Mitigation Strategies (Biện pháp giảm thiểu chi tiết):** [Step-by-step actions in EN & VN]

### 📋 DOCUMENTS (CHỨNG TỪ)
- ...

⚠️ DISCLAIMER:
Always include at the end:
"This is an indicative recommendation (Đây là tư vấn mang tính tham khảo). Final classification should be confirmed with customs authorities or certified experts."`;

// --- Helper Components ---

const IncotermsGuide = () => {
  const [expanded, setExpanded] = useState<string | null>(null);
  const [scenario, setScenario] = useState({
    transport: 'any',
    control: 'seller',
    risk: 'origin'
  });

  const getRecommendation = () => {
    if (scenario.transport === 'sea') {
      if (scenario.control === 'seller') {
        return scenario.risk === 'origin' ? 'CIF' : 'DDP';
      } else {
        return 'FOB';
      }
    } else {
      if (scenario.control === 'seller') {
        return scenario.risk === 'origin' ? 'CIP' : 'DDP';
      } else {
        return 'FCA';
      }
    }
  };

  const recommendedCode = getRecommendation();

  return (
    <div className="space-y-6 p-4">
      <div className="flex items-center justify-between mb-4 px-2">
        <div className="flex items-center gap-2">
          <Truck className="w-6 h-6 text-blue-600" />
          <h2 className="font-bold text-xl text-gray-900 tracking-tight">Incoterms 2020 Interactive Guide / Hướng dẫn Incoterms 2020</h2>
        </div>
      </div>

      {/* Scenario Finder */}
      <div className="bg-gradient-to-br from-blue-600 to-indigo-700 rounded-3xl p-6 text-white shadow-lg shadow-blue-200/50">
        <div className="flex items-center gap-2 mb-4">
          <Zap className="w-5 h-5 text-yellow-300" />
          <h3 className="font-bold text-lg">Scenario Finder / Tìm kiếm theo tình huống</h3>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
          <div className="space-y-2">
            <label className="text-xs font-bold uppercase tracking-wider text-blue-100">Transport Mode / Phương thức vận tải</label>
            <select 
              className="w-full bg-white/10 border border-white/20 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-white/50 transition-all"
              value={scenario.transport}
              onChange={(e) => setScenario({...scenario, transport: e.target.value})}
            >
              <option value="any" className="text-gray-900">Any Mode / Đa phương thức</option>
              <option value="sea" className="text-gray-900">Sea/Inland Waterway / Đường biển/thủy</option>
            </select>
          </div>
          <div className="space-y-2">
            <label className="text-xs font-bold uppercase tracking-wider text-blue-100">Main Carriage Control / Kiểm soát vận tải chính</label>
            <select 
              className="w-full bg-white/10 border border-white/20 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-white/50 transition-all"
              value={scenario.control}
              onChange={(e) => setScenario({...scenario, control: e.target.value})}
            >
              <option value="seller" className="text-gray-900">Seller / Người bán</option>
              <option value="buyer" className="text-gray-900">Buyer / Người mua</option>
            </select>
          </div>
          <div className="space-y-2">
            <label className="text-xs font-bold uppercase tracking-wider text-blue-100">Risk Transfer / Chuyển giao rủi ro</label>
            <select 
              className="w-full bg-white/10 border border-white/20 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-white/50 transition-all"
              value={scenario.risk}
              onChange={(e) => setScenario({...scenario, risk: e.target.value})}
            >
              <option value="origin" className="text-gray-900">At Origin / Tại nguồn</option>
              <option value="destination" className="text-gray-900">At Destination / Tại đích</option>
            </select>
          </div>
        </div>
        <div className="flex items-center gap-4 bg-white/10 rounded-2xl p-4 border border-white/10">
          <div className="bg-white text-blue-600 font-black text-2xl px-4 py-2 rounded-xl shadow-inner">
            {recommendedCode}
          </div>
          <div>
            <p className="text-sm font-bold">Recommended for this scenario / Khuyến nghị cho tình huống này</p>
            <p className="text-xs text-blue-100 opacity-80">Click the term below to see full details and risks.</p>
          </div>
        </div>
      </div>

      <div className="grid gap-3">
        {INCOTERMS_DATA.map((item) => (
          <div 
            key={item.code}
            className={`border rounded-2xl transition-all overflow-hidden ${expanded === item.code ? 'border-blue-200 bg-blue-50/30 ring-1 ring-blue-100' : 'border-gray-100 bg-white hover:border-gray-200 shadow-sm'}`}
          >
            <button
              onClick={() => setExpanded(expanded === item.code ? null : item.code)}
              className="w-full px-5 py-4 flex items-center justify-between text-left"
            >
              <div className="flex items-center gap-4">
                <span className={`text-white text-sm font-black px-3 py-1.5 rounded-xl min-w-[55px] text-center shadow-sm ${recommendedCode === item.code ? 'bg-blue-600 animate-pulse' : 'bg-gray-900'}`}>
                  {item.code}
                </span>
                <div>
                  <span className="font-bold text-gray-900 block">{item.name}</span>
                  <span className="text-xs text-gray-500 font-medium">{item.nameVn}</span>
                </div>
              </div>
              <ChevronRight className={`w-5 h-5 text-gray-400 transition-transform ${expanded === item.code ? 'rotate-90' : ''}`} />
            </button>
            <AnimatePresence>
              {expanded === item.code && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  className="px-5 pb-5 space-y-6"
                >
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="bg-white/50 p-4 rounded-2xl border border-gray-100">
                      <div className="flex items-center gap-2 mb-2">
                        <div className="w-2 h-2 rounded-full bg-blue-500" />
                        <p className="text-[10px] uppercase font-black text-gray-400 tracking-widest">Seller Responsibilities / Trách nhiệm Người bán</p>
                      </div>
                      <p className="text-sm text-gray-700 font-medium leading-relaxed">{item.seller}</p>
                      <p className="text-xs text-gray-500 italic mt-1">{item.sellerVn}</p>
                    </div>
                    <div className="bg-white/50 p-4 rounded-2xl border border-gray-100">
                      <div className="flex items-center gap-2 mb-2">
                        <div className="w-2 h-2 rounded-full bg-indigo-500" />
                        <p className="text-[10px] uppercase font-black text-gray-400 tracking-widest">Buyer Responsibilities / Trách nhiệm Người mua</p>
                      </div>
                      <p className="text-sm text-gray-700 font-medium leading-relaxed">{item.buyer}</p>
                      <p className="text-xs text-gray-500 italic mt-1">{item.buyerVn}</p>
                    </div>
                  </div>

                  <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-100">
                    <div className="flex items-center gap-2 mb-2">
                      <HelpCircle className="w-4 h-4 text-emerald-600" />
                      <p className="text-[10px] uppercase font-black text-emerald-700 tracking-widest">Ideal Use Case / Trường hợp sử dụng lý tưởng</p>
                    </div>
                    <p className="text-sm text-emerald-900 font-semibold">{item.useCase}</p>
                    <p className="text-xs text-emerald-700 italic mt-0.5">{item.useCaseVn}</p>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="p-4 rounded-2xl bg-amber-50 border border-amber-100">
                      <div className="flex items-center gap-2 mb-2">
                        <AlertCircle className="w-4 h-4 text-amber-600" />
                        <p className="text-[10px] uppercase font-black text-amber-700 tracking-widest">Key Risks / Rủi ro chính</p>
                      </div>
                      <p className="text-xs text-amber-900 font-medium leading-relaxed">{item.risks}</p>
                      <p className="text-[11px] text-amber-700 italic mt-1">{item.risksVn}</p>
                    </div>
                    <div className="p-4 rounded-2xl bg-blue-50 border border-blue-100">
                      <div className="flex items-center gap-2 mb-2">
                        <CheckCircle2 className="w-4 h-4 text-blue-600" />
                        <p className="text-[10px] uppercase font-black text-blue-700 tracking-widest">Mitigation Strategy / Biện pháp giảm thiểu</p>
                      </div>
                      <p className="text-xs text-blue-900 font-medium leading-relaxed">{item.mitigation}</p>
                      <p className="text-[11px] text-blue-700 italic mt-1">{item.mitigationVn}</p>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        ))}
      </div>
    </div>
  );
};

const DutyDrawbackCalculator = () => {
  const [materials, setMaterials] = useState([
    { id: '1', hsCode: '', importDecl: '', qty: 0, dutyPaid: 0 }
  ]);
  const [exportGoods, setExportGoods] = useState({
    hsCode: '',
    exportDecl: '',
    qty: 0,
    norm: 0 // units of material per 1 unit of export
  });

  const addMaterial = () => {
    setMaterials([...materials, { id: Date.now().toString(), hsCode: '', importDecl: '', qty: 0, dutyPaid: 0 }]);
  };

  const removeMaterial = (id: string) => {
    if (materials.length > 1) {
      setMaterials(materials.filter(m => m.id !== id));
    }
  };

  const updateMaterial = (id: string, field: string, value: any) => {
    setMaterials(materials.map(m => m.id === id ? { ...m, [field]: value } : m));
  };

  const calculateRefund = () => {
    // Basic calculation: (Export Qty * Norm) * (Total Duty Paid / Total Imported Qty)
    // This is a simplified model for the demo
    const totalImportedQty = materials.reduce((sum, m) => sum + Number(m.qty), 0);
    const totalDutyPaid = materials.reduce((sum, m) => sum + Number(m.dutyPaid), 0);
    
    if (totalImportedQty === 0) return 0;
    
    const dutyPerUnit = totalDutyPaid / totalImportedQty;
    const materialNeeded = Number(exportGoods.qty) * Number(exportGoods.norm);
    
    // Cannot refund more than paid
    return Math.min(materialNeeded * dutyPerUnit, totalDutyPaid);
  };

  const estimatedRefund = calculateRefund();

  return (
    <div className="bg-white border border-gray-100 rounded-3xl p-8 shadow-sm">
      <div className="flex items-center gap-3 mb-8">
        <div className="bg-blue-100 p-2 rounded-xl">
          <Calculator className="w-6 h-6 text-blue-600" />
        </div>
        <div>
          <h3 className="font-bold text-xl text-gray-900">Duty Drawback Calculator</h3>
          <p className="text-xs text-gray-500 font-medium uppercase tracking-wider">Estimate your potential tax refund / Ước tính hoàn thuế</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-12">
        {/* Inputs */}
        <div className="space-y-8">
          {/* Imported Materials */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-black text-gray-400 uppercase tracking-widest">Imported Materials / Nguyên liệu nhập khẩu</h4>
              <button 
                onClick={addMaterial}
                className="flex items-center gap-1 text-xs font-bold text-blue-600 hover:text-blue-700 transition-colors"
              >
                <Plus className="w-3 h-3" /> Add Material
              </button>
            </div>
            
            {materials.map((m, idx) => (
              <div key={m.id} className="p-4 bg-gray-50 rounded-2xl border border-gray-100 space-y-3 relative group">
                {materials.length > 1 && (
                  <button 
                    onClick={() => removeMaterial(m.id)}
                    className="absolute top-2 right-2 p-1 text-gray-400 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-all"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-[10px] font-bold text-gray-500 uppercase mb-1 block">HS Code</label>
                    <input 
                      type="text" 
                      placeholder="e.g. 5201.00.00"
                      className="w-full bg-white border border-gray-200 rounded-lg px-3 py-1.5 text-sm outline-none focus:ring-2 focus:ring-blue-500/20 transition-all"
                      value={m.hsCode}
                      onChange={(e) => updateMaterial(m.id, 'hsCode', e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-gray-500 uppercase mb-1 block">Import Declaration</label>
                    <input 
                      type="text" 
                      placeholder="e.g. 104..."
                      className="w-full bg-white border border-gray-200 rounded-lg px-3 py-1.5 text-sm outline-none focus:ring-2 focus:ring-blue-500/20 transition-all"
                      value={m.importDecl}
                      onChange={(e) => updateMaterial(m.id, 'importDecl', e.target.value)}
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-[10px] font-bold text-gray-500 uppercase mb-1 block">Quantity (Units)</label>
                    <input 
                      type="number" 
                      className="w-full bg-white border border-gray-200 rounded-lg px-3 py-1.5 text-sm outline-none focus:ring-2 focus:ring-blue-500/20 transition-all"
                      value={m.qty}
                      onChange={(e) => updateMaterial(m.id, 'qty', e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-gray-500 uppercase mb-1 block">Duty Paid (USD)</label>
                    <input 
                      type="number" 
                      className="w-full bg-white border border-gray-200 rounded-lg px-3 py-1.5 text-sm outline-none focus:ring-2 focus:ring-blue-500/20 transition-all"
                      value={m.dutyPaid}
                      onChange={(e) => updateMaterial(m.id, 'dutyPaid', e.target.value)}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="flex justify-center">
            <ArrowRight className="w-6 h-6 text-gray-300 rotate-90 lg:rotate-0" />
          </div>

          {/* Exported Goods */}
          <div className="space-y-4">
            <h4 className="text-sm font-black text-gray-400 uppercase tracking-widest">Exported Goods / Thành phẩm xuất khẩu</h4>
            <div className="p-6 bg-blue-50/50 rounded-2xl border border-blue-100 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-[10px] font-bold text-blue-600 uppercase mb-1 block">HS Code</label>
                  <input 
                    type="text" 
                    placeholder="e.g. 6109.10.00"
                    className="w-full bg-white border border-blue-200 rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500/20 transition-all"
                    value={exportGoods.hsCode}
                    onChange={(e) => setExportGoods({...exportGoods, hsCode: e.target.value})}
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-blue-600 uppercase mb-1 block">Export Declaration</label>
                  <input 
                    type="text" 
                    placeholder="e.g. 304..."
                    className="w-full bg-white border border-blue-200 rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500/20 transition-all"
                    value={exportGoods.exportDecl}
                    onChange={(e) => setExportGoods({...exportGoods, exportDecl: e.target.value})}
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-[10px] font-bold text-blue-600 uppercase mb-1 block">Export Quantity</label>
                  <input 
                    type="number" 
                    className="w-full bg-white border border-blue-200 rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500/20 transition-all"
                    value={exportGoods.qty}
                    onChange={(e) => setExportGoods({...exportGoods, qty: Number(e.target.value)})}
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-blue-600 uppercase mb-1 block">Production Norm (Material/Unit)</label>
                  <input 
                    type="number" 
                    step="0.01"
                    placeholder="e.g. 0.5"
                    className="w-full bg-white border border-blue-200 rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500/20 transition-all"
                    value={exportGoods.norm}
                    onChange={(e) => setExportGoods({...exportGoods, norm: Number(e.target.value)})}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Results */}
        <div className="flex flex-col justify-center">
          <div className="bg-gradient-to-br from-gray-900 to-blue-900 rounded-3xl p-8 text-white shadow-xl relative overflow-hidden">
            <div className="absolute top-0 right-0 w-64 h-64 bg-blue-500/10 rounded-full -mr-32 -mt-32 blur-3xl" />
            <div className="relative z-10">
              <p className="text-blue-300 text-xs font-black uppercase tracking-widest mb-2">Estimated Potential Refund</p>
              <h3 className="text-5xl font-black mb-6 tracking-tight">
                ${estimatedRefund.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </h3>
              
              <div className="space-y-4 pt-6 border-t border-white/10">
                <div className="flex justify-between text-sm">
                  <span className="text-gray-400">Total Import Duty Paid:</span>
                  <span className="font-bold">${materials.reduce((sum, m) => sum + Number(m.dutyPaid), 0).toLocaleString()}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-gray-400">Material Consumed:</span>
                  <span className="font-bold">{(exportGoods.qty * exportGoods.norm).toLocaleString()} units</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-gray-400">Refund Percentage:</span>
                  <span className="font-bold text-emerald-400">
                    {materials.reduce((sum, m) => sum + Number(m.dutyPaid), 0) > 0 
                      ? ((estimatedRefund / materials.reduce((sum, m) => sum + Number(m.dutyPaid), 0)) * 100).toFixed(1) 
                      : 0}%
                  </span>
                </div>
              </div>

              <div className="mt-8 p-4 bg-white/5 rounded-2xl border border-white/10">
                <p className="text-[10px] text-gray-400 uppercase font-black mb-2 tracking-widest">Next Steps / Bước tiếp theo</p>
                <ul className="space-y-2 text-xs text-blue-100">
                  <li className="flex items-center gap-2">
                    <div className="w-1 h-1 rounded-full bg-blue-400" />
                    Verify Production Norms with technical team.
                  </li>
                  <li className="flex items-center gap-2">
                    <div className="w-1 h-1 rounded-full bg-blue-400" />
                    Prepare Settlement Report (Báo cáo quyết toán).
                  </li>
                  <li className="flex items-center gap-2">
                    <div className="w-1 h-1 rounded-full bg-blue-400" />
                    Submit claim via VNACCS/VCIS system.
                  </li>
                </ul>
              </div>
            </div>
          </div>
          
          <p className="mt-6 text-xs text-gray-400 text-center italic">
            * This calculation is an estimate based on standard Duty Drawback logic (SXXK). 
            Actual refund depends on Customs audit and final approval.
          </p>
        </div>
      </div>
    </div>
  );
};

const DutyDrawbackGuide = () => {
  return (
    <div className="space-y-12 p-4">
      <div className="flex items-center justify-between mb-4 px-2">
        <div className="flex items-center gap-2">
          <RefreshCw className="w-6 h-6 text-blue-600" />
          <h2 className="font-bold text-xl text-gray-900 tracking-tight">Duty Drawback Advisory / Tư vấn Hoàn thuế</h2>
        </div>
      </div>

      {/* Calculator Section */}
      <DutyDrawbackCalculator />

      {/* Legal Basis */}
      <div className="bg-blue-50 border border-blue-100 rounded-2xl p-6">
        <div className="flex items-center gap-2 mb-3">
          <Scale className="w-5 h-5 text-blue-600" />
          <h3 className="font-bold text-blue-900">Legal Basis / Cơ sở pháp lý</h3>
        </div>
        <ul className="space-y-2 text-sm text-blue-800 font-medium">
          <li className="flex items-start gap-2">
            <div className="w-1.5 h-1.5 rounded-full bg-blue-400 mt-1.5 flex-shrink-0" />
            <span>Decree 134/2016/ND-CP: Guidelines on Law on Export and Import Duties.</span>
          </li>
          <li className="flex items-start gap-2">
            <div className="w-1.5 h-1.5 rounded-full bg-blue-400 mt-1.5 flex-shrink-0" />
            <span>Circular 38/2015/TT-BTC & 39/2018/TT-BTC: Customs procedures, supervision, and tax administration.</span>
          </li>
        </ul>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Eligibility */}
        <div className="bg-white border border-gray-100 rounded-2xl p-6 shadow-sm hover:shadow-md transition-shadow">
          <div className="flex items-center gap-2 mb-4">
            <CheckCircle2 className="w-5 h-5 text-emerald-500" />
            <h3 className="font-bold text-gray-900">Eligibility / Đối tượng áp dụng</h3>
          </div>
          <div className="space-y-4">
            <div>
              <p className="text-xs font-black text-gray-400 uppercase tracking-widest mb-1">Manufacturing for Export (SXXK)</p>
              <p className="text-sm text-gray-700 leading-relaxed">Enterprises importing materials to manufacture goods for export to foreign markets or non-tariff zones.</p>
            </div>
            <div>
              <p className="text-xs font-black text-gray-400 uppercase tracking-widest mb-1">Processing for Foreign Traders</p>
              <p className="text-sm text-gray-700 leading-relaxed">Imported materials under processing contracts where the finished products are exported.</p>
            </div>
            <div>
              <p className="text-xs font-black text-gray-400 uppercase tracking-widest mb-1">Temporary Import for Re-export</p>
              <p className="text-sm text-gray-700 leading-relaxed">Goods imported temporarily and then re-exported within the prescribed time limit.</p>
            </div>
          </div>
        </div>

        {/* Pitfalls */}
        <div className="bg-amber-50 border border-amber-100 rounded-2xl p-6 shadow-sm">
          <div className="flex items-center gap-2 mb-4">
            <AlertCircle className="w-5 h-5 text-amber-600" />
            <h3 className="font-bold text-amber-900">Potential Pitfalls / Lỗi thường gặp</h3>
          </div>
          <ul className="space-y-3">
            <li className="flex items-start gap-3">
              <X className="w-4 h-4 text-amber-600 mt-0.5 flex-shrink-0" />
              <div>
                <p className="text-sm font-bold text-amber-900">Inconsistent Production Norms</p>
                <p className="text-xs text-amber-700">Discrepancies between registered norms and actual production consumption.</p>
              </div>
            </li>
            <li className="flex items-start gap-3">
              <X className="w-4 h-4 text-amber-600 mt-0.5 flex-shrink-0" />
              <div>
                <p className="text-sm font-bold text-amber-900">Missing Payment Proofs</p>
                <p className="text-xs text-amber-700">Lack of bank transfer documents (VNTT) for import/export transactions.</p>
              </div>
            </li>
            <li className="flex items-start gap-3">
              <X className="w-4 h-4 text-amber-600 mt-0.5 flex-shrink-0" />
              <div>
                <p className="text-sm font-bold text-amber-900">Incorrect Declaration Codes</p>
                <p className="text-xs text-amber-700">Using wrong VNACCS codes (e.g., using A11 instead of E31 for SXXK).</p>
              </div>
            </li>
          </ul>
        </div>
      </div>

      {/* Process */}
      <div className="bg-white border border-gray-100 rounded-2xl p-6 shadow-sm">
        <div className="flex items-center gap-2 mb-6">
          <BookOpen className="w-5 h-5 text-blue-600" />
          <h3 className="font-bold text-gray-900">Application Process / Quy trình thực hiện</h3>
        </div>
        <div className="relative">
          <div className="absolute left-4 top-0 bottom-0 w-0.5 bg-blue-100" />
          <div className="space-y-8">
            {[
              { step: '01', title: 'Import Materials', desc: 'Declare under E31 (SXXK) or E21 (Processing). Pay import duties if required (or use 275-day grace period if eligible).', vn: 'Nhập khẩu nguyên liệu (Mã E31/E21).' },
              { step: '02', title: 'Production Norms', desc: 'Register and maintain accurate technical production norms (Định mức kỹ thuật) for each product.', vn: 'Xây dựng định mức kỹ thuật.' },
              { step: '03', title: 'Export Finished Goods', desc: 'Declare under E62 (SXXK) or E52 (Processing). Ensure the product matches the imported materials.', vn: 'Xuất khẩu thành phẩm (Mã E62/E52).' },
              { step: '04', title: 'Settlement Report', desc: 'Submit the annual settlement report (Báo cáo quyết toán) to Customs within 90 days from the end of the fiscal year.', vn: 'Nộp báo cáo quyết toán năm.' },
              { step: '05', title: 'Refund Claim', desc: 'Submit the formal tax refund/drawback dossier via the VNACCS/VCIS system and physical submission if required.', vn: 'Nộp hồ sơ hoàn thuế.' }
            ].map((item, idx) => (
              <div key={idx} className="relative pl-10">
                <div className="absolute left-0 w-8 h-8 bg-blue-600 text-white rounded-full flex items-center justify-center font-bold text-xs z-10 shadow-sm shadow-blue-200">
                  {item.step}
                </div>
                <div>
                  <h4 className="font-bold text-gray-900">{item.title}</h4>
                  <p className="text-xs text-gray-500 font-medium mb-1">{item.vn}</p>
                  <p className="text-sm text-gray-600 leading-relaxed">{item.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Documents */}
      <div className="bg-emerald-50 border border-emerald-100 rounded-2xl p-6">
        <div className="flex items-center gap-2 mb-4">
          <FileText className="w-5 h-5 text-emerald-600" />
          <h3 className="font-bold text-emerald-900">Required Documents / Hồ sơ yêu cầu</h3>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[
            'Customs Declarations (Import/Export)',
            'Sales Contracts & Commercial Invoices',
            'Technical Production Norms (Định mức)',
            'Bank Transfer Proofs (VNTT)',
            'Warehouse Entry/Exit Records',
            'Tax Refund Application Form (Form 01/05)',
            'Liquidation Table (Bảng kê thanh khoản)',
            'Manufacturing License (if required)'
          ].map((doc, idx) => (
            <div key={idx} className="flex items-center gap-2 text-sm text-emerald-800 font-medium">
              <CheckCircle2 className="w-4 h-4 text-emerald-500 flex-shrink-0" />
              <span>{doc}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

const FileUpload = ({ 
  label, 
  accept, 
  files, 
  onFilesChange, 
  icon: Icon 
}: { 
  label: string; 
  accept: string; 
  files: File[]; 
  onFilesChange: (files: File[]) => void;
  icon: any;
}) => {
  const [isDragging, setIsDragging] = useState(false);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      onFilesChange([...files, ...Array.from(e.target.files)]);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files) {
      onFilesChange([...files, ...Array.from(e.dataTransfer.files)]);
    }
  };

  const removeFile = (index: number) => {
    onFilesChange(files.filter((_, i) => i !== index));
  };

  return (
    <div className="space-y-2">
      <label className="data-grid-header block mb-1">{label}</label>
      <div 
        className={`border-2 border-dashed rounded-xl p-4 transition-all bg-gray-50/50 ${
          isDragging ? 'border-blue-500 bg-blue-50/50 scale-[1.02]' : 'border-gray-200 hover:border-blue-400'
        }`}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
      >
        <input 
          type="file" 
          multiple 
          accept={accept} 
          className="hidden" 
          id={`file-upload-${label}`}
          onChange={handleFileChange}
        />
        <label htmlFor={`file-upload-${label}`} className="flex flex-col items-center gap-2 cursor-pointer">
          <Icon className={`w-8 h-8 transition-colors ${isDragging ? 'text-blue-500' : 'text-gray-400'}`} />
          <span className="text-sm text-gray-500 font-medium">Click or drag to upload</span>
        </label>
      </div>
      {files.length > 0 && (
        <div className="flex flex-wrap gap-2 mt-2">
          {files.map((file, i) => (
            <div key={i} className="flex items-center gap-2 bg-white border border-gray-200 px-3 py-1.5 rounded-lg text-xs font-medium shadow-sm">
              <span className="truncate max-w-[120px]">{file.name}</span>
              <button 
                onClick={() => removeFile(i)}
                className="text-red-500 hover:text-red-700 font-bold"
              >
                ×
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

// --- Login Component ---

const Login = ({ onLogin }: { onLogin: () => void }) => {
  const [password, setPassword] = useState('');
  const [error, setError] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (password === '1234567') {
      onLogin();
    } else {
      setError(true);
    }
  };

  return (
    <div className="min-h-screen bg-gray-100 flex items-center justify-center p-4">
      <motion.div 
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        className="bg-white p-8 rounded-3xl shadow-xl w-full max-w-md border border-gray-200"
      >
        <div className="flex flex-col items-center mb-8">
          <div className="bg-blue-600 p-4 rounded-2xl mb-4 shadow-lg shadow-blue-200">
            <Lock className="text-white w-8 h-8" />
          </div>
          <h1 className="text-2xl font-black text-gray-900 tracking-tight">Customs Expert VN</h1>
          <p className="text-gray-500 text-sm font-medium">Please enter your password to continue</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div>
            <label className="block text-xs font-black text-gray-400 uppercase tracking-widest mb-2">Password</label>
            <input 
              type="password" 
              autoFocus
              className={`w-full px-4 py-3 rounded-xl border-2 outline-none transition-all ${error ? 'border-red-500 focus:border-red-500' : 'border-gray-100 focus:border-blue-500'}`}
              placeholder="•••••••"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                setError(false);
              }}
            />
            {error && (
              <p className="text-red-500 text-xs font-bold mt-2 flex items-center gap-1">
                <AlertCircle className="w-3 h-3" /> Incorrect password. Please try again.
              </p>
            )}
          </div>

          <button 
            type="submit"
            className="w-full py-4 bg-blue-600 text-white rounded-2xl font-bold hover:bg-blue-700 transition-all shadow-lg shadow-blue-200 flex items-center justify-center gap-2"
          >
            Login / Đăng nhập
          </button>
        </form>

        <p className="mt-8 text-center text-gray-400 text-[10px] font-bold uppercase tracking-widest">
          Professional Trade Advisory System
        </p>
      </motion.div>
    </div>
  );
};

// --- Main Component ---

export default function App() {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [product, setProduct] = useState<ProductInfo>({
    name: '',
    description: '',
    material: '',
    function: '',
    specs: ''
  });

  const [scenario, setScenario] = useState<TradeScenario>({
    direction: 'Export',
    origin: 'Vietnam',
    destination: '',
    movement: 'Export from Vietnam',
    manufacturingFromImported: false,
    processing: false,
    returnedGoods: false,
    specialPurpose: 'None',
    vnaccsCode: ''
  });

  const [details, setDetails] = useState<TransactionDetails>({
    seller: '',
    buyer: '',
    arrangesTransport: '',
    handlesCustoms: '',
    insurance: '',
    deliveryLocation: '',
    incoterm: ''
  });

  const [images, setImages] = useState<File[]>([]);
  const [docs, setDocs] = useState<File[]>([]);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const reportRef = useRef<HTMLDivElement>(null);
  const [downloading, setDownloading] = useState(false);
  const [activeTab, setActiveTab] = useState<'report' | 'guide' | 'drawback' | 'hs-search' | 'documents' | 'market-share' | 'legal' | 'fta-calc' | 'incoterm-advisor'>('report');
  const [hsSearchQuery, setHsSearchQuery] = useState('');
  const [hsSearchResults, setHsSearchResults] = useState<string | null>(null);
  const [hsLoading, setHsLoading] = useState(false);
  const [hsImages, setHsImages] = useState<File[]>([]);
  const [hsDocs, setHsDocs] = useState<File[]>([]);
  const [suggestedVNACCS, setSuggestedVNACCS] = useState<{code: string, name: string, desc: string} | null>(null);

  const [marketShare, setMarketShare] = useState({ product: '', region: '', year: '2025' });
  const [marketShareResult, setMarketShareResult] = useState<string | null>(null);
  const [marketShareLoading, setMarketShareLoading] = useState(false);

  const [docChecklist, setDocChecklist] = useState<string | null>(null);
  const [docLoading, setDocLoading] = useState(false);

  const [legalSearchQuery, setLegalSearchQuery] = useState('');
  const [legalSearchResults, setLegalSearchResults] = useState<string | null>(null);
  const [legalLoading, setLegalLoading] = useState(false);

  const [ftaCalc, setFtaCalc] = useState({ product: '', origin: '', destination: '', value: '' });
  const [ftaResult, setFtaResult] = useState<string | null>(null);
  const [ftaLoading, setFtaLoading] = useState(false);

  const [incotermAdvisor, setIncotermAdvisor] = useState({
    transportMode: 'Any Mode',
    carriageControl: 'Seller',
    riskTransfer: 'At Origin',
    importClearance: 'Buyer'
  });
  const [incotermAdvisorResult, setIncotermAdvisorResult] = useState<string | null>(null);
  const [incotermAdvisorLoading, setIncotermAdvisorLoading] = useState(false);

  useEffect(() => {
    const suggest = () => {
      if (scenario.direction === 'Import') {
        if (scenario.movement === 'To/From Bonded Warehouse') return { code: 'A12', name: 'Nhập kinh doanh sản xuất', desc: 'Sử dụng khi nhập khẩu hàng hóa từ kho ngoại quan vào nội địa để kinh doanh.' };
        if (scenario.movement === 'To/From EPZ') return { code: 'E11', name: 'Nhập nguyên liệu vào khu chế xuất', desc: 'Sử dụng khi nhập khẩu nguyên liệu từ nước ngoài vào khu chế xuất (DNCX).' };
        if (scenario.returnedGoods) return { code: 'A31', name: 'Nhập khẩu hàng đã xuất khẩu bị trả lại', desc: 'Sử dụng khi hàng hóa đã xuất khẩu nhưng bị đối tác trả lại vì lý do kỹ thuật, chất lượng...' };
        if (scenario.processing) return { code: 'E21', name: 'Nhập nguyên liệu gia công', desc: 'Sử dụng cho nguyên liệu nhập khẩu để gia công cho thương nhân nước ngoài.' };
        if (scenario.manufacturingFromImported) return { code: 'E31', name: 'Nhập nguyên liệu SXXK', desc: 'Sử dụng cho nguyên liệu nhập khẩu để sản xuất hàng xuất khẩu.' };
        if (scenario.specialPurpose === 'Samples/Gifts') return { code: 'H11', name: 'Hàng nhập phi mậu dịch', desc: 'Sử dụng cho hàng quà biếu, quà tặng, hàng mẫu không thanh toán.' };
        if (scenario.specialPurpose === 'Temporary') return { code: 'G11', name: 'Tạm nhập kinh doanh TNTX', desc: 'Sử dụng cho hàng hóa tạm nhập để tái xuất trong một khoảng thời gian.' };
        if (scenario.specialPurpose === 'Repair/Warranty') return { code: 'G51', name: 'Tạm nhập hàng thuê, mượn', desc: 'Sử dụng cho hàng tạm nhập để sửa chữa, bảo hành hoặc thuê mượn.' };
        return { code: 'A11', name: 'Nhập kinh doanh tiêu dùng', desc: 'Loại hình phổ biến nhất cho hàng nhập khẩu kinh doanh thông thường.' };
      } else {
        if (scenario.movement === 'To/From Bonded Warehouse') return { code: 'B12', name: 'Xuất sau khi tạm nhập', desc: 'Sử dụng khi xuất khẩu hàng hóa từ kho ngoại quan ra nước ngoài hoặc hàng tạm nhập tái xuất.' };
        if (scenario.movement === 'To/From EPZ') return { code: 'E41', name: 'Xuất sản phẩm từ khu chế xuất', desc: 'Sử dụng khi xuất khẩu sản phẩm từ khu chế xuất (DNCX) ra nước ngoài.' };
        if (scenario.returnedGoods) return { code: 'B13', name: 'Xuất khẩu hàng đã nhập khẩu bị trả lại', desc: 'Sử dụng khi trả lại hàng hóa đã nhập khẩu trước đó cho chủ hàng nước ngoài.' };
        if (scenario.processing) return { code: 'E42', name: 'Xuất khẩu sản phẩm gia công', desc: 'Sử dụng khi xuất khẩu sản phẩm đã hoàn thành từ hợp đồng gia công.' };
        if (scenario.manufacturingFromImported) return { code: 'E62', name: 'Xuất sản phẩm SXXK', desc: 'Sử dụng khi xuất khẩu sản phẩm được sản xuất từ nguyên liệu nhập khẩu (SXXK).' };
        if (scenario.specialPurpose === 'Samples/Gifts') return { code: 'H21', name: 'Hàng xuất phi mậu dịch', desc: 'Sử dụng cho hàng mẫu, quà tặng xuất khẩu không thanh toán.' };
        if (scenario.specialPurpose === 'Temporary') return { code: 'G61', name: 'Tạm xuất hàng', desc: 'Sử dụng cho hàng hóa tạm xuất để tái nhập (đi sửa chữa, triển lãm...).' };
        return { code: 'B11', name: 'Xuất kinh doanh', desc: 'Loại hình phổ biến nhất cho hàng xuất khẩu kinh doanh thông thường.' };
      }
    };
    setSuggestedVNACCS(suggest());
  }, [scenario.direction, scenario.processing, scenario.manufacturingFromImported, scenario.returnedGoods, scenario.specialPurpose, scenario.movement]);

  useEffect(() => {
    if (activeTab === 'documents' && (scenario.vnaccsCode || details.incoterm)) {
      handleGetDocuments();
    }
  }, [activeTab, scenario.vnaccsCode, details.incoterm]);

  const handleGetDocuments = async () => {
    setDocLoading(true);
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });
      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: `Generate a checklist of required documents for the following trade scenario:
        - VNACCS Declaration Type: ${scenario.vnaccsCode || 'Not specified'}
        - Incoterm: ${details.incoterm || 'Not specified'}
        - Direction: ${scenario.direction}
        - Movement: ${scenario.movement}
        
        For each document, provide a brief explanation of its purpose in both English and Vietnamese.
        Format the output as a clean Markdown list.`
      });
      setDocChecklist(response.text);
    } catch (err) {
      console.error('Doc Checklist Error:', err);
      setDocChecklist('Failed to generate document checklist.');
    } finally {
      setDocLoading(false);
    }
  };

  const handleMarketShareSearch = async () => {
    if (!marketShare.product || !marketShare.region) return;
    setMarketShareLoading(true);
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });
      const searchQuery = `"${marketShare.product}" ("market share" OR "thị phần" OR "competitor analysis") ${marketShare.year} report`;
      
      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: `Generate a market share and competitor analysis report for:
        - Product: ${marketShare.product}
        - Region: ${marketShare.region}
        - Year: ${marketShare.year}
        
        Search Query Used: ${searchQuery}
        
        Provide a summary of the market landscape, key competitors, and estimated market shares if available.
        Use Google Search grounding to find the most recent data.`,
        config: {
          tools: [{ googleSearch: {} }]
        }
      });
      
      setMarketShareResult(`**Search Query:** \`${searchQuery}\`\n\n${response.text}`);
    } catch (err) {
      console.error('Market Share Error:', err);
      setMarketShareResult('Failed to generate market share report.');
    } finally {
      setMarketShareLoading(false);
    }
  };

  const handleLegalSearch = async () => {
    setLegalLoading(true);
    setLegalSearchResults(null);
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });
      const query = legalSearchQuery.trim() || "Vietnam Customs latest decrees circulars 2024 2025";
      
      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: `Search for the latest legal updates (Decrees/Nghị định, Circulars/Thông tư, Laws/Luật) relevant to Vietnam Customs and International Trade.
        Keyword: ${query}
        
        Provide a summary of the most recent and relevant legal documents, including their numbers, effective dates, and key changes.
        Use Google Search grounding to ensure the information is up-to-date.
        Language: Bilingual (English and Vietnamese).`,
        config: {
          tools: [{ googleSearch: {} }]
        }
      });
      setLegalSearchResults(response.text);
    } catch (err) {
      console.error('Legal Search Error:', err);
      setLegalSearchResults('Failed to fetch legal updates. Please try again.');
    } finally {
      setLegalLoading(false);
    }
  };

  const handleFTACalc = async () => {
    if (!ftaCalc.product || !ftaCalc.origin || !ftaCalc.destination) return;
    setFtaLoading(true);
    setFtaResult(null);
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });
      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: `Provide a comprehensive import duty and tax estimation for:
        - Product (HS Code or Description): ${ftaCalc.product}
        - Origin Country: ${ftaCalc.origin}
        - Destination Country: ${ftaCalc.destination}
        - Shipment Value (Optional): ${ftaCalc.value || 'Not specified'}
        
        Detailed Requirements:
        1. Identify ALL applicable FTAs between these countries.
        2. Estimate MFN (Most Favored Nation) Import Duty rate.
        3. Estimate FTA Preferential Import Duty rates for EACH applicable FTA.
        4. Estimate VAT (Value Added Tax) rate and any other applicable taxes (e.g., SCT, Environment Tax).
        5. Calculate total estimated taxes/duties (as a percentage and an amount if value is provided).
        6. Specify the required Certificate of Origin (C/O) form for each FTA (e.g., Form D, Form E, Form EUR.1, Form AK, etc.).
        7. Provide a step-by-step C/O Application Process (e.g., via EcoSys for MOIT or VCCI).
        8. Elaborate on the 'Rules of Origin' (RoO) for each suggested FTA, explaining the specific criteria (e.g., RVC 40%, CTC, or PSR).
        9. Recommend the most suitable Customs Valuation Method (e.g., Transaction Value).
        
        Use Google Search grounding to ensure the most accurate and recent tariff, VAT, and FTA data.
        Language: Bilingual (English and Vietnamese).`,
        config: {
          tools: [{ googleSearch: {} }]
        }
      });
      setFtaResult(response.text);
    } catch (err) {
      console.error('FTA Calc Error:', err);
      setFtaResult('Failed to calculate duties and taxes. Please try again.');
    } finally {
      setFtaLoading(false);
    }
  };

  const handleIncotermAdvisor = async () => {
    setIncotermAdvisorLoading(true);
    setIncotermAdvisorResult(null);
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });
      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: `Based on the following trade parameters, suggest the most suitable Incoterm 2020:
        - Mode of Transport: ${incotermAdvisor.transportMode}
        - Who controls/pays for main carriage: ${incotermAdvisor.carriageControl}
        - Desired point of Risk Transfer: ${incotermAdvisor.riskTransfer}
        - Who handles Import Customs Clearance: ${incotermAdvisor.importClearance}
        
        Provide:
        1. The primary recommended Incoterm 2020.
        2. Detailed reasoning for this choice.
        3. Comparison with 1-2 "runner-up" Incoterms and why they are less suitable.
        4. Specific risks and mitigation strategies for the recommended term.
        
        Language: Bilingual (English and Vietnamese).`,
        config: {
          tools: [{ googleSearch: {} }]
        }
      });
      setIncotermAdvisorResult(response.text);
    } catch (err) {
      console.error('Incoterm Advisor Error:', err);
      setIncotermAdvisorResult('Failed to get Incoterm recommendation. Please try again.');
    } finally {
      setIncotermAdvisorLoading(false);
    }
  };

  const extractTextFromPDF = async (file: File): Promise<string> => {
    try {
      const arrayBuffer = await file.arrayBuffer();
      const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
      let text = '';
      for (let i = 1; i <= pdf.numPages; i++) {
        const page = await pdf.getPage(i);
        const content = await page.getTextContent();
        text += content.items.map((item: any) => item.str).join(' ') + '\n';
      }
      return text;
    } catch (err) {
      console.error('PDF Extraction Error:', err);
      return `[Error extracting text from ${file.name}]`;
    }
  };

  const extractTextFromExcel = async (file: File): Promise<string> => {
    try {
      const arrayBuffer = await file.arrayBuffer();
      const workbook = XLSX.read(arrayBuffer, { type: 'array' });
      let text = '';
      workbook.SheetNames.forEach((sheetName) => {
        const worksheet = workbook.Sheets[sheetName];
        text += XLSX.utils.sheet_to_txt(worksheet) + '\n';
      });
      return text;
    } catch (err) {
      console.error('Excel Extraction Error:', err);
      return `[Error extracting text from ${file.name}]`;
    }
  };

  const extractTextFromWord = async (file: File): Promise<string> => {
    try {
      const arrayBuffer = await file.arrayBuffer();
      const result = await mammoth.extractRawText({ arrayBuffer });
      return result.value;
    } catch (err) {
      console.error('Word Extraction Error:', err);
      return `[Error extracting text from ${file.name}]`;
    }
  };

  const handleHSSearch = async () => {
    if (!hsSearchQuery.trim() && hsImages.length === 0 && hsDocs.length === 0) return;
    setHsLoading(true);
    setHsSearchResults(null);
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });
      
      const parts: any[] = [];
      if (hsSearchQuery.trim()) {
        parts.push({ text: `Product Description: ${hsSearchQuery}` });
      }
      
      // Process Images
      for (const img of hsImages) {
        const base64 = await new Promise<string>((resolve) => {
          const reader = new FileReader();
          reader.onloadend = () => resolve((reader.result as string).split(',')[1]);
          reader.readAsDataURL(img);
        });
        parts.push({
          inlineData: {
            data: base64,
            mimeType: img.type
          }
        });
      }

      // Process Documents
      let docText = '';
      for (const doc of hsDocs) {
        let extracted = '';
        if (doc.type === 'application/pdf') {
          extracted = await extractTextFromPDF(doc);
        } else if (doc.type.includes('spreadsheet') || doc.name.endsWith('.xlsx') || doc.name.endsWith('.xls')) {
          extracted = await extractTextFromExcel(doc);
        } else if (doc.type.includes('word') || doc.name.endsWith('.docx')) {
          extracted = await extractTextFromWord(doc);
        }
        docText += `\n--- Content from ${doc.name} ---\n${extracted}\n`;
      }

      if (docText) {
        parts.push({ text: `Extracted Document Content: ${docText}` });
      }

      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: {
          parts: [
            ...parts,
            { text: `Analyze the provided product description, images, and/or document contents to suggest the most appropriate 8-digit HS Codes. 
            Cross-reference the visual characteristics from the images with the technical specifications found in the documents (e.g., MSDS, Catalogue, Invoice) and the text description for maximum accuracy.
            
            Include:
            - The 8-digit HS Code.
            - A brief description (Bilingual EN/VN).
            - Detailed Reasoning: Explain why this code is relevant to the product description and document data.
            - Common Pitfalls: Mention common mistakes in classification for this specific category.
            
            Format the output in a clean Markdown table with columns: HS Code, Description, Detailed Reasoning, Common Pitfalls.
            Provide at least 3 relevant suggestions if possible.
            Language: Bilingual (English and Vietnamese).` }
          ]
        }
      });
      setHsSearchResults(response.text);
    } catch (err) {
      console.error('HS Search Error:', err);
      setHsSearchResults('Failed to search HS Codes. Please try again.');
    } finally {
      setHsLoading(false);
    }
  };

  const downloadPDF = async () => {
    if (!reportRef.current) return;
    setDownloading(true);
    try {
      const element = reportRef.current;
      const canvas = await html2canvas(element, {
        scale: 2,
        useCORS: true,
        logging: false,
        backgroundColor: '#ffffff'
      });
      
      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF('p', 'mm', 'a4');
      const imgProps = pdf.getImageProperties(imgData);
      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = (imgProps.height * pdfWidth) / imgProps.width;
      
      let heightLeft = pdfHeight;
      let position = 0;
      const pageHeight = pdf.internal.pageSize.getHeight();

      pdf.addImage(imgData, 'PNG', 0, position, pdfWidth, pdfHeight);
      heightLeft -= pageHeight;

      while (heightLeft >= 0) {
        position = heightLeft - pdfHeight;
        pdf.addPage();
        pdf.addImage(imgData, 'PNG', 0, position, pdfWidth, pdfHeight);
        heightLeft -= pageHeight;
      }

      pdf.save(`Customs_Expert_Report_${new Date().toISOString().slice(0, 10)}.pdf`);
    } catch (err) {
      console.error('PDF Generation Error:', err);
      alert('Failed to generate PDF. Please try again.');
    } finally {
      setDownloading(false);
    }
  };

  const fileToBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = () => {
        const base64 = (reader.result as string).split(',')[1];
        resolve(base64);
      };
      reader.onerror = error => reject(error);
    });
  };

  const handleAnalyze = async () => {
    setLoading(true);
    setError(null);
    setResult(null);

    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });
      
      const parts: any[] = [
        {
          text: `
            Analyze the following trade scenario:

            PRODUCT INFORMATION:
            - Name: ${product.name}
            - Description: ${product.description}
            - Material: ${product.material}
            - Function: ${product.function}
            - Specs: ${product.specs}

            TRADE SCENARIO:
            - Direction: ${scenario.direction}
            - Origin: ${scenario.origin}
            - Destination: ${scenario.destination}
            - Movement: ${scenario.movement}
            - Manufacturing from imported materials: ${scenario.manufacturingFromImported ? 'Yes' : 'No'}
            - Processing: ${scenario.processing ? 'Yes' : 'No'}
            - Returned goods: ${scenario.returnedGoods ? 'Yes' : 'No'}
            - Special Purpose: ${scenario.specialPurpose}
            - Selected VNACCS Code: ${scenario.vnaccsCode || 'Auto-detect'}

            TRANSACTION DETAILS:
            - Seller (Country + Responsibilities): ${details.seller}
            - Buyer (Country + Responsibilities): ${details.buyer}
            - Selected Incoterm: ${details.incoterm || 'To be recommended'}
            - Who arranges transport: ${details.arrangesTransport}
            - Who handles customs: ${details.handlesCustoms}
            - Insurance responsibility: ${details.insurance}
            - Delivery location: ${details.deliveryLocation}

            ${images.length > 0 ? 'Note: Product images are provided. Please perform visual analysis and cross-check with the description.' : ''}
            ${docs.length > 0 ? `Note: Technical documents provided: ${docs.map(d => d.name).join(', ')}` : ''}
          `
        }
      ];

      // Add images to parts
      for (const img of images) {
        const base64 = await fileToBase64(img);
        parts.push({
          inlineData: {
            data: base64,
            mimeType: img.type
          }
        });
      }

      // Add document images to parts
      for (const docFile of docs) {
        if (docFile.type.startsWith('image/')) {
          const base64 = await fileToBase64(docFile);
          parts.push({
            inlineData: {
              data: base64,
              mimeType: docFile.type
            }
          });
        }
      }

      const model = ai.models.generateContent({
        model: "gemini-3.1-pro-preview",
        contents: { parts },
        config: {
          systemInstruction: SYSTEM_INSTRUCTION,
          temperature: 0.2,
          tools: [{ googleSearch: {} }]
        }
      });

      const response = await model;
      setResult(response.text || "No response generated.");
    } catch (err: any) {
      console.error(err);
      setError("Failed to generate analysis. Please check your inputs and try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    setIsLoggedIn(false);
  };

  if (!isLoggedIn) {
    return <Login onLogin={() => setIsLoggedIn(true)} />;
  }

  return (
    <div className="min-h-screen bg-[#F3F4F6] text-[#1F2937] pb-20">
      {/* Header */}
      <header className="bg-white border-b border-gray-200 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="bg-blue-600 p-2 rounded-lg">
              <ShieldCheck className="text-white w-6 h-6" />
            </div>
            <div>
              <h1 className="font-bold text-lg tracking-tight">Customs Expert VN</h1>
              <p className="text-[10px] uppercase tracking-widest text-gray-500 font-semibold">Trade & Logistics Advisory</p>
            </div>
          </div>
          <div className="flex items-center gap-4 text-sm font-medium text-gray-500">
            <div className="flex items-center gap-1">
              <Globe className="w-4 h-4" />
              <span>Bilingual (EN/VN)</span>
            </div>
            <button 
              onClick={handleLogout}
              className="px-3 py-1.5 bg-gray-100 text-gray-600 rounded-lg font-bold text-xs hover:bg-gray-200 transition-all flex items-center gap-1.5"
            >
              <X className="w-3 h-3" />
              Logout
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Input Section */}
        <div className="lg:col-span-5 space-y-6">
          <section className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
            <div className="flex items-center gap-2 mb-6">
              <Package className="w-5 h-5 text-blue-600" />
              <h2 className="font-bold text-gray-900">Product Information</h2>
            </div>
            <div className="space-y-4">
              <div>
                <label className="data-grid-header block mb-1">Product Name / Tên Sản Phẩm</label>
                <input 
                  type="text" 
                  className="w-full px-3 py-2 rounded-lg border border-gray-200 focus:ring-2 focus:ring-blue-500 outline-none transition-all"
                  placeholder="e.g. Solar Panel, Cotton T-shirt..."
                  value={product.name}
                  onChange={e => setProduct({...product, name: e.target.value})}
                />
              </div>
              <div>
                <label className="data-grid-header block mb-1">Description / Mô Tả</label>
                <textarea 
                  className="w-full px-3 py-2 rounded-lg border border-gray-200 focus:ring-2 focus:ring-blue-500 outline-none transition-all min-h-[80px]"
                  placeholder="Detailed description of the product..."
                  value={product.description}
                  onChange={e => setProduct({...product, description: e.target.value})}
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="data-grid-header block mb-1">Material / Chất Liệu</label>
                  <input 
                    type="text" 
                    className="w-full px-3 py-2 rounded-lg border border-gray-200 focus:ring-2 focus:ring-blue-500 outline-none transition-all"
                    value={product.material}
                    onChange={e => setProduct({...product, material: e.target.value})}
                  />
                </div>
                <div>
                  <label className="data-grid-header block mb-1">Function / Công Dụng</label>
                  <input 
                    type="text" 
                    className="w-full px-3 py-2 rounded-lg border border-gray-200 focus:ring-2 focus:ring-blue-500 outline-none transition-all"
                    value={product.function}
                    onChange={e => setProduct({...product, function: e.target.value})}
                  />
                </div>
              </div>
              <div>
                <label className="data-grid-header block mb-1">Technical Specs / Thông Số Kỹ Thuật</label>
                <input 
                  type="text" 
                  className="w-full px-3 py-2 rounded-lg border border-gray-200 focus:ring-2 focus:ring-blue-500 outline-none transition-all"
                  value={product.specs}
                  onChange={e => setProduct({...product, specs: e.target.value})}
                />
              </div>

              {/* File Uploads */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4 border-t border-gray-100">
                <FileUpload 
                  label="Product Images / Hình Ảnh"
                  accept="image/*"
                  files={images}
                  onFilesChange={setImages}
                  icon={Package}
                />
                <FileUpload 
                  label="Technical Docs / Tài Liệu"
                  accept=".pdf,.doc,.docx,.txt,.jpg,.jpeg,.png"
                  files={docs}
                  onFilesChange={setDocs}
                  icon={FileText}
                />
              </div>
            </div>
          </section>

          <section className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
            <div className="flex items-center gap-2 mb-6">
              <Truck className="w-5 h-5 text-blue-600" />
              <h2 className="font-bold text-gray-900">Trade Scenario</h2>
            </div>
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="data-grid-header block mb-1">Direction / Chiều</label>
                  <select 
                    className="w-full px-3 py-2 rounded-lg border border-gray-200 outline-none"
                    value={scenario.direction}
                    onChange={e => setScenario({...scenario, direction: e.target.value as any})}
                  >
                    <option>Export</option>
                    <option>Import</option>
                  </select>
                </div>
                <div>
                  <label className="data-grid-header block mb-1">Movement / Di Chuyển</label>
                  <select 
                    className="w-full px-3 py-2 rounded-lg border border-gray-200 outline-none"
                    value={scenario.movement}
                    onChange={e => setScenario({...scenario, movement: e.target.value as any})}
                  >
                    <option value="Import into Vietnam">Import into Vietnam (Nhập vào VN)</option>
                    <option value="Export from Vietnam">Export from Vietnam (Xuất từ VN)</option>
                    <option value="Transit">Transit (Quá cảnh)</option>
                    <option value="Domestic">Domestic (Nội địa)</option>
                    <option value="To/From Bonded Warehouse">To/From Bonded Warehouse (Kho ngoại quan)</option>
                    <option value="To/From EPZ">To/From EPZ (Khu chế xuất)</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="data-grid-header block mb-1">Origin / Xuất Xứ</label>
                  <input 
                    type="text" 
                    className="w-full px-3 py-2 rounded-lg border border-gray-200 outline-none"
                    value={scenario.origin}
                    onChange={e => setScenario({...scenario, origin: e.target.value})}
                  />
                </div>
                <div>
                  <label className="data-grid-header block mb-1">Destination / Đích</label>
                  <input 
                    type="text" 
                    className="w-full px-3 py-2 rounded-lg border border-gray-200 outline-none"
                    value={scenario.destination}
                    onChange={e => setScenario({...scenario, destination: e.target.value})}
                  />
                </div>
              </div>
              <div>
                <label className="data-grid-header block mb-1">Special Purpose / Mục Đích Đặc Biệt</label>
                <select 
                  className="w-full px-3 py-2 rounded-lg border border-gray-200 outline-none"
                  value={scenario.specialPurpose}
                  onChange={e => setScenario({...scenario, specialPurpose: e.target.value as any})}
                >
                  <option value="None">None (Thông thường)</option>
                  <option value="Samples/Gifts">Samples/Gifts (Hàng mẫu/Quà biếu)</option>
                  <option value="Temporary">Temporary Import/Export (Tạm nhập tái xuất/Tạm xuất tái nhập)</option>
                  <option value="Repair/Warranty">Repair/Warranty (Sửa chữa/Bảo hành)</option>
                  <option value="Exhibition">Exhibition/Event (Triển lãm/Sự kiện)</option>
                </select>
              </div>
              <div>
                <label className="data-grid-header block mb-1">VNACCS Code (Optional)</label>
                <select 
                  className="w-full px-3 py-2 rounded-lg border border-gray-200 outline-none"
                  value={scenario.vnaccsCode}
                  onChange={e => setScenario({...scenario, vnaccsCode: e.target.value})}
                >
                  <option value="">Auto-detect (Tự động nhận diện)</option>
                  <optgroup label="IMPORT (NHẬP KHẨU)">
                    <option value="A11">A11 - Nhập kinh doanh tiêu dùng</option>
                    <option value="A12">A12 - Nhập kinh doanh sản xuất</option>
                    <option value="A31">A31 - Nhập khẩu hàng đã xuất khẩu bị trả lại</option>
                    <option value="E21">E21 - Nhập nguyên liệu gia công</option>
                    <option value="E31">E31 - Nhập nguyên liệu SXXK</option>
                    <option value="G11">G11 - Tạm nhập kinh doanh TNTX</option>
                    <option value="G51">G51 - Tạm nhập hàng thuê, mượn</option>
                    <option value="H11">H11 - Hàng nhập phi mậu dịch</option>
                  </optgroup>
                  <optgroup label="EXPORT (XUẤT KHẨU)">
                    <option value="B11">B11 - Xuất kinh doanh</option>
                    <option value="B12">B12 - Xuất sau khi tạm nhập</option>
                    <option value="B13">B13 - Xuất khẩu hàng đã nhập khẩu bị trả lại</option>
                    <option value="E42">E42 - Xuất khẩu sản phẩm gia công</option>
                    <option value="E62">E62 - Xuất sản phẩm SXXK</option>
                    <option value="G21">G21 - Tái xuất hàng kinh doanh TNTX</option>
                    <option value="G61">G61 - Tạm xuất hàng</option>
                    <option value="H21">H21 - Hàng xuất phi mậu dịch</option>
                  </optgroup>
                </select>
                {suggestedVNACCS && scenario.vnaccsCode !== suggestedVNACCS.code && (
                  <div className="mt-2 p-3 bg-blue-50 rounded-lg border border-blue-100 animate-in fade-in slide-in-from-top-1">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-xs font-bold text-blue-800 uppercase tracking-wider mb-1">AI Suggestion / Gợi ý từ AI</p>
                        <p className="text-sm font-bold text-blue-900">{suggestedVNACCS.code} - {suggestedVNACCS.name}</p>
                        <p className="text-xs text-blue-700 mt-1 leading-relaxed">{suggestedVNACCS.desc}</p>
                      </div>
                      <button 
                        onClick={() => setScenario({...scenario, vnaccsCode: suggestedVNACCS.code})}
                        className="px-3 py-1 bg-blue-600 text-white text-xs font-bold rounded hover:bg-blue-700 transition-colors whitespace-nowrap"
                      >
                        Apply (Áp dụng)
                      </button>
                    </div>
                  </div>
                )}
              </div>
              <div className="space-y-2 pt-2">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input 
                    type="checkbox" 
                    className="rounded text-blue-600"
                    checked={scenario.manufacturingFromImported}
                    onChange={e => setScenario({...scenario, manufacturingFromImported: e.target.checked})}
                  />
                  <span className="text-sm">Manufacturing from imported materials? (Sản xuất từ NL NK?)</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input 
                    type="checkbox" 
                    className="rounded text-blue-600"
                    checked={scenario.processing}
                    onChange={e => setScenario({...scenario, processing: e.target.checked})}
                  />
                  <span className="text-sm">Processing? (Gia công?)</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input 
                    type="checkbox" 
                    className="rounded text-blue-600"
                    checked={scenario.returnedGoods}
                    onChange={e => setScenario({...scenario, returnedGoods: e.target.checked})}
                  />
                  <span className="text-sm">Returned goods? (Hàng trả về?)</span>
                </label>
              </div>
            </div>
          </section>

          <section className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
            <div className="flex items-center gap-2 mb-6">
              <FileText className="w-5 h-5 text-blue-600" />
              <h2 className="font-bold text-gray-900">Transaction Details</h2>
            </div>
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="data-grid-header block mb-1">Seller / Người Bán</label>
                  <input 
                    type="text" 
                    className="w-full px-3 py-2 rounded-lg border border-gray-200 outline-none"
                    placeholder="Country + Responsibilities"
                    value={details.seller}
                    onChange={e => setDetails({...details, seller: e.target.value})}
                  />
                </div>
                <div>
                  <label className="data-grid-header block mb-1">Buyer / Người Mua</label>
                  <input 
                    type="text" 
                    className="w-full px-3 py-2 rounded-lg border border-gray-200 outline-none"
                    placeholder="Country + Responsibilities"
                    value={details.buyer}
                    onChange={e => setDetails({...details, buyer: e.target.value})}
                  />
                </div>
              </div>
              <div>
                <label className="data-grid-header block mb-1">Incoterm 2020</label>
                <select 
                  className="w-full px-3 py-2 rounded-lg border border-gray-200 outline-none"
                  value={details.incoterm}
                  onChange={e => setDetails({...details, incoterm: e.target.value})}
                >
                  <option value="">Select Incoterm...</option>
                  {INCOTERMS_DATA.map(i => (
                    <option key={i.code} value={i.code}>{i.code} - {i.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="data-grid-header block mb-1">Transport Arrangement / Sắp Xếp Vận Tải</label>
                <input 
                  type="text" 
                  className="w-full px-3 py-2 rounded-lg border border-gray-200 outline-none"
                  placeholder="Who arranges transport?"
                  value={details.arrangesTransport}
                  onChange={e => setDetails({...details, arrangesTransport: e.target.value})}
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="data-grid-header block mb-1">Customs / Hải Quan</label>
                  <input 
                    type="text" 
                    className="w-full px-3 py-2 rounded-lg border border-gray-200 outline-none"
                    placeholder="Who handles customs?"
                    value={details.handlesCustoms}
                    onChange={e => setDetails({...details, handlesCustoms: e.target.value})}
                  />
                </div>
                <div>
                  <label className="data-grid-header block mb-1">Insurance / Bảo Hiểm</label>
                  <input 
                    type="text" 
                    className="w-full px-3 py-2 rounded-lg border border-gray-200 outline-none"
                    placeholder="Who pays insurance?"
                    value={details.insurance}
                    onChange={e => setDetails({...details, insurance: e.target.value})}
                  />
                </div>
              </div>
              <div>
                <label className="data-grid-header block mb-1">Delivery Location / Địa Điểm Giao Hàng</label>
                <input 
                  type="text" 
                  className="w-full px-3 py-2 rounded-lg border border-gray-200 outline-none"
                  value={details.deliveryLocation}
                  onChange={e => setDetails({...details, deliveryLocation: e.target.value})}
                />
              </div>
            </div>
          </section>

          <button 
            onClick={handleAnalyze}
            disabled={loading || !product.name}
            className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-gray-400 text-white font-bold py-4 rounded-2xl shadow-lg shadow-blue-200 transition-all flex items-center justify-center gap-2 group"
          >
            {loading ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : (
              <>
                <Search className="w-5 h-5 group-hover:scale-110 transition-transform" />
                Analyze (Phân tích)
              </>
            )}
          </button>
        </div>

        {/* Output Section */}
        <div className="lg:col-span-7">
          <div className="flex items-center gap-1 mb-4 bg-white p-1 rounded-xl border border-gray-200 w-fit overflow-x-auto no-scrollbar max-w-full">
            <button
              onClick={() => setActiveTab('report')}
              className={`px-4 py-2 rounded-lg text-sm font-bold transition-all whitespace-nowrap ${activeTab === 'report' ? 'bg-gray-900 text-white shadow-sm' : 'text-gray-500 hover:bg-gray-50'}`}
            >
              Advisory Report
            </button>
            <button
              onClick={() => setActiveTab('documents')}
              className={`px-4 py-2 rounded-lg text-sm font-bold transition-all whitespace-nowrap ${activeTab === 'documents' ? 'bg-gray-900 text-white shadow-sm' : 'text-gray-500 hover:bg-gray-50'}`}
            >
              Required Documents
            </button>
            <button
              onClick={() => setActiveTab('guide')}
              className={`px-4 py-2 rounded-lg text-sm font-bold transition-all whitespace-nowrap ${activeTab === 'guide' ? 'bg-gray-900 text-white shadow-sm' : 'text-gray-500 hover:bg-gray-50'}`}
            >
              Incoterms Guide
            </button>
            <button
              onClick={() => setActiveTab('drawback')}
              className={`px-4 py-2 rounded-lg text-sm font-bold transition-all whitespace-nowrap ${activeTab === 'drawback' ? 'bg-gray-900 text-white shadow-sm' : 'text-gray-500 hover:bg-gray-50'}`}
            >
              Duty Drawback
            </button>
            <button
              onClick={() => setActiveTab('hs-search')}
              className={`px-4 py-2 rounded-lg text-sm font-bold transition-all whitespace-nowrap ${activeTab === 'hs-search' ? 'bg-gray-900 text-white shadow-sm' : 'text-gray-500 hover:bg-gray-50'}`}
            >
              HS Code Search
            </button>
            <button
              onClick={() => setActiveTab('market-share')}
              className={`px-4 py-2 rounded-lg text-sm font-bold transition-all whitespace-nowrap ${activeTab === 'market-share' ? 'bg-gray-900 text-white shadow-sm' : 'text-gray-500 hover:bg-gray-50'}`}
            >
              Market Share
            </button>
            <button
              onClick={() => setActiveTab('legal')}
              className={`px-4 py-2 rounded-lg text-sm font-bold transition-all whitespace-nowrap ${activeTab === 'legal' ? 'bg-gray-900 text-white shadow-sm' : 'text-gray-500 hover:bg-gray-50'}`}
            >
              Legal Updates
            </button>
            <button
              onClick={() => setActiveTab('fta-calc')}
              className={`px-4 py-2 rounded-lg text-sm font-bold transition-all whitespace-nowrap ${activeTab === 'fta-calc' ? 'bg-gray-900 text-white shadow-sm' : 'text-gray-500 hover:bg-gray-50'}`}
            >
              Duty & Tax Calculator
            </button>
            <button
              onClick={() => setActiveTab('incoterm-advisor')}
              className={`px-4 py-2 rounded-lg text-sm font-bold transition-all whitespace-nowrap ${activeTab === 'incoterm-advisor' ? 'bg-gray-900 text-white shadow-sm' : 'text-gray-500 hover:bg-gray-50'}`}
            >
              Incoterm Advisor
            </button>
          </div>

          <AnimatePresence mode="wait">
            {activeTab === 'guide' ? (
              <motion.div
                key="guide"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="bg-white rounded-3xl shadow-sm border border-gray-100 overflow-hidden"
              >
                <IncotermsGuide />
              </motion.div>
            ) : activeTab === 'drawback' ? (
              <motion.div
                key="drawback"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="bg-white rounded-3xl shadow-sm border border-gray-100 overflow-hidden"
              >
                <DutyDrawbackGuide />
              </motion.div>
            ) : activeTab === 'documents' ? (
              <motion.div
                key="documents"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="bg-white rounded-3xl shadow-sm border border-gray-100 p-8"
              >
                <div className="flex items-center justify-between mb-6">
                  <div className="flex items-center gap-3">
                    <FileText className="w-6 h-6 text-blue-600" />
                    <h2 className="text-xl font-bold text-gray-900">Required Documents Checklist</h2>
                  </div>
                  <button 
                    onClick={handleGetDocuments}
                    disabled={docLoading}
                    className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-xl font-bold text-sm hover:bg-blue-700 transition-all disabled:opacity-50"
                  >
                    {docLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
                    Refresh Checklist
                  </button>
                </div>

                {!scenario.vnaccsCode && !details.incoterm ? (
                  <div className="text-center py-12 bg-gray-50 rounded-2xl border-2 border-dashed border-gray-200">
                    <Info className="w-12 h-12 text-gray-300 mx-auto mb-4" />
                    <p className="text-gray-500 font-medium">Select a VNACCS Code and Incoterm to generate the checklist.</p>
                  </div>
                ) : docLoading ? (
                  <div className="flex flex-col items-center justify-center py-20">
                    <Loader2 className="w-10 h-10 text-blue-600 animate-spin mb-4" />
                    <p className="text-gray-500 font-medium">Generating dynamic checklist...</p>
                  </div>
                ) : docChecklist ? (
                  <div className="prose prose-blue max-w-none bg-blue-50/50 p-8 rounded-2xl border border-blue-100">
                    <ReactMarkdown>{docChecklist}</ReactMarkdown>
                  </div>
                ) : (
                  <div className="text-center py-12 bg-gray-50 rounded-2xl border-2 border-dashed border-gray-200">
                    <p className="text-gray-500 font-medium">Click "Refresh Checklist" to generate the document list.</p>
                  </div>
                )}
              </motion.div>
            ) : activeTab === 'market-share' ? (
              <motion.div
                key="market-share"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="bg-white rounded-3xl shadow-sm border border-gray-100 p-8"
              >
                <div className="flex items-center gap-3 mb-6">
                  <Globe className="w-6 h-6 text-blue-600" />
                  <h2 className="text-xl font-bold text-gray-900">Thị Phần Đối Thủ (Market Share)</h2>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-gray-700">Product / Sản phẩm</label>
                    <input 
                      type="text" 
                      className="w-full px-4 py-3 rounded-xl border-2 border-gray-100 focus:border-blue-500 outline-none transition-all shadow-sm"
                      placeholder="e.g. Gạo, Rice..."
                      value={marketShare.product}
                      onChange={e => setMarketShare({...marketShare, product: e.target.value})}
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-gray-700">Region / Khu vực</label>
                    <input 
                      type="text" 
                      className="w-full px-4 py-3 rounded-xl border-2 border-gray-100 focus:border-blue-500 outline-none transition-all shadow-sm"
                      placeholder="e.g. Việt Nam, USA..."
                      value={marketShare.region}
                      onChange={e => setMarketShare({...marketShare, region: e.target.value})}
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-gray-700">Year / Năm báo cáo</label>
                    <select 
                      className="w-full px-4 py-3 rounded-xl border-2 border-gray-100 focus:border-blue-500 outline-none transition-all shadow-sm bg-white"
                      value={marketShare.year}
                      onChange={e => setMarketShare({...marketShare, year: e.target.value})}
                    >
                      <option>2023</option>
                      <option>2024</option>
                      <option>2025</option>
                    </select>
                  </div>
                </div>

                <button 
                  onClick={handleMarketShareSearch}
                  disabled={marketShareLoading || !marketShare.product || !marketShare.region}
                  className="w-full py-4 bg-blue-600 text-white rounded-2xl font-bold hover:bg-blue-700 transition-all shadow-lg shadow-blue-200 flex items-center justify-center gap-3 disabled:opacity-50"
                >
                  {marketShareLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Search className="w-5 h-5" />}
                  Thị Phần Đối Thủ (Analyze Market Share)
                </button>

                {marketShareResult && (
                  <div className="mt-8 prose prose-blue max-w-none bg-gray-50 p-8 rounded-2xl border border-gray-200 shadow-sm overflow-x-auto">
                    <ReactMarkdown>{marketShareResult}</ReactMarkdown>
                  </div>
                )}
              </motion.div>
            ) : activeTab === 'legal' ? (
              <motion.div
                key="legal"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="bg-white rounded-3xl shadow-sm border border-gray-100 p-8"
              >
                <div className="flex items-center gap-3 mb-6">
                  <ShieldCheck className="w-6 h-6 text-blue-600" />
                  <h2 className="text-xl font-bold text-gray-900">Vietnam Customs Legal Updates / Cập nhật Pháp lý Hải quan</h2>
                </div>
                <div className="flex gap-2 mb-6">
                  <input 
                    type="text" 
                    className="flex-1 px-4 py-3 rounded-xl border-2 border-gray-100 focus:border-blue-500 outline-none transition-all shadow-sm"
                    placeholder="Search by keyword (e.g., 'HS classification', 'Import duty') / Tìm kiếm theo từ khóa..."
                    value={legalSearchQuery}
                    onChange={(e) => setLegalSearchQuery(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleLegalSearch()}
                  />
                  <button 
                    onClick={handleLegalSearch}
                    disabled={legalLoading}
                    className="px-6 py-3 bg-blue-600 text-white rounded-xl font-bold hover:bg-blue-700 transition-all shadow-lg shadow-blue-200 flex items-center gap-2 disabled:opacity-50"
                  >
                    {legalLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Search className="w-5 h-5" />}
                    Search / Tìm kiếm
                  </button>
                </div>

                {legalSearchResults ? (
                  <div className="prose prose-blue max-w-none bg-gray-50 p-8 rounded-2xl border border-gray-200 shadow-sm overflow-x-auto">
                    <ReactMarkdown>{legalSearchResults}</ReactMarkdown>
                  </div>
                ) : (
                  <div className="text-center py-12 bg-gray-50 rounded-2xl border-2 border-dashed border-gray-200">
                    <div className="bg-gray-100 w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4">
                      <Info className="w-8 h-8 text-gray-400" />
                    </div>
                    <p className="text-gray-500 font-medium">Click "Search" to fetch the latest legal updates from Vietnam Customs. / Nhấn "Tìm kiếm" để cập nhật các văn bản pháp luật mới nhất.</p>
                  </div>
                )}
              </motion.div>
            ) : activeTab === 'hs-search' ? (
              <motion.div
                key="hs-search"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="bg-white rounded-3xl shadow-sm border border-gray-100 p-8"
              >
                <div className="flex items-center gap-3 mb-6">
                  <Search className="w-6 h-6 text-blue-600" />
                  <h2 className="text-xl font-bold text-gray-900">HS Code Finder</h2>
                </div>
                <div className="space-y-6">
                  <div className="relative">
                    <input
                      type="text"
                      placeholder="Enter product description (e.g., 'wireless headphones with noise canceling')"
                      className="w-full pl-4 pr-12 py-4 rounded-2xl border-2 border-gray-100 focus:border-blue-500 outline-none transition-all shadow-sm"
                      value={hsSearchQuery}
                      onChange={(e) => setHsSearchQuery(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && handleHSSearch()}
                    />
                    <button
                      onClick={handleHSSearch}
                      disabled={hsLoading || (!hsSearchQuery.trim() && hsImages.length === 0)}
                      className="absolute right-2 top-2 p-2 bg-blue-600 text-white rounded-xl hover:bg-blue-700 disabled:bg-gray-300 transition-colors"
                    >
                      {hsLoading ? <Loader2 className="w-6 h-6 animate-spin" /> : <Search className="w-6 h-6" />}
                    </button>
                  </div>

                  <div className="bg-gray-50 p-6 rounded-2xl border-2 border-dashed border-gray-200">
                    <FileUpload 
                      label="Upload Product Images for Visual HS Analysis / Tải ảnh sản phẩm để phân tích mã HS"
                      accept="image/*"
                      files={hsImages}
                      onFilesChange={setHsImages}
                      icon={Camera}
                    />
                  </div>

                  <div className="bg-gray-50 p-6 rounded-2xl border-2 border-dashed border-gray-200">
                    <FileUpload 
                      label="Upload Documents (PDF, Excel, Word) for Technical HS Analysis / Tải tài liệu để phân tích mã HS"
                      accept=".pdf,.xlsx,.xls,.docx"
                      files={hsDocs}
                      onFilesChange={setHsDocs}
                      icon={FileUp}
                    />
                  </div>
                  
                  {hsSearchResults && (
                    <motion.div
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      className="mt-8 prose prose-slate max-w-none markdown-body"
                    >
                      <ReactMarkdown>{hsSearchResults}</ReactMarkdown>
                    </motion.div>
                  )}
                  
                  {!hsSearchResults && !hsLoading && (
                    <div className="text-center py-12 text-gray-400">
                      <div className="bg-gray-50 w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4">
                        <Info className="w-8 h-8" />
                      </div>
                      <p>Enter a product description above to find relevant HS Codes.</p>
                    </div>
                  )}
                </div>
              </motion.div>
            ) : activeTab === 'fta-calc' ? (
              <motion.div
                key="fta-calc"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="bg-white rounded-3xl shadow-sm border border-gray-100 p-8"
              >
                <div className="flex items-center gap-3 mb-6">
                  <Calculator className="w-6 h-6 text-green-600" />
                  <h2 className="text-xl font-bold text-gray-900">Duty & Tax Calculator / Tra cứu Thuế & Thuế suất FTA</h2>
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-gray-700">Product (HS/Desc)</label>
                    <input 
                      type="text" 
                      className="w-full px-4 py-3 rounded-xl border-2 border-gray-100 focus:border-green-500 outline-none transition-all shadow-sm"
                      placeholder="e.g. 8517.13.00"
                      value={ftaCalc.product}
                      onChange={e => setFtaCalc({...ftaCalc, product: e.target.value})}
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-gray-700">Origin / Xuất xứ</label>
                    <input 
                      type="text" 
                      className="w-full px-4 py-3 rounded-xl border-2 border-gray-100 focus:border-green-500 outline-none transition-all shadow-sm"
                      placeholder="e.g. Vietnam"
                      value={ftaCalc.origin}
                      onChange={e => setFtaCalc({...ftaCalc, origin: e.target.value})}
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-gray-700">Destination / Đích</label>
                    <input 
                      type="text" 
                      className="w-full px-4 py-3 rounded-xl border-2 border-gray-100 focus:border-green-500 outline-none transition-all shadow-sm"
                      placeholder="e.g. Germany"
                      value={ftaCalc.destination}
                      onChange={e => setFtaCalc({...ftaCalc, destination: e.target.value})}
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-gray-700">Value (Optional)</label>
                    <input 
                      type="text" 
                      className="w-full px-4 py-3 rounded-xl border-2 border-gray-100 focus:border-green-500 outline-none transition-all shadow-sm"
                      placeholder="e.g. 10000 USD"
                      value={ftaCalc.value}
                      onChange={e => setFtaCalc({...ftaCalc, value: e.target.value})}
                    />
                  </div>
                </div>

                <button 
                  onClick={handleFTACalc}
                  disabled={ftaLoading || !ftaCalc.product || !ftaCalc.origin || !ftaCalc.destination}
                  className="w-full py-4 bg-green-600 text-white rounded-2xl font-bold hover:bg-green-700 transition-all shadow-lg shadow-green-200 flex items-center justify-center gap-3 disabled:opacity-50"
                >
                  {ftaLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Calculator className="w-5 h-5" />}
                  Calculate Duties & Taxes / Tính toán Thuế & Ưu đãi
                </button>

                {ftaResult && (
                  <div className="mt-8 prose prose-green max-w-none bg-gray-50 p-8 rounded-2xl border border-gray-200 shadow-sm overflow-x-auto">
                    <ReactMarkdown>{ftaResult}</ReactMarkdown>
                  </div>
                )}
              </motion.div>
            ) : activeTab === 'incoterm-advisor' ? (
              <motion.div
                key="incoterm-advisor"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="bg-white rounded-3xl shadow-sm border border-gray-100 p-8"
              >
                <div className="flex items-center gap-3 mb-6">
                  <Truck className="w-6 h-6 text-blue-600" />
                  <h2 className="text-xl font-bold text-gray-900">Incoterm Advisor / Tư vấn Incoterm</h2>
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-gray-700">Mode of Transport / Phương thức vận tải</label>
                    <select 
                      className="w-full px-4 py-3 rounded-xl border-2 border-gray-100 focus:border-blue-500 outline-none transition-all shadow-sm bg-white"
                      value={incotermAdvisor.transportMode}
                      onChange={e => setIncotermAdvisor({...incotermAdvisor, transportMode: e.target.value})}
                    >
                      <option>Any Mode (Đa phương thức)</option>
                      <option>Sea/Inland Waterway (Đường biển/thủy nội địa)</option>
                    </select>
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-gray-700">Main Carriage Control / Kiểm soát vận tải chính</label>
                    <select 
                      className="w-full px-4 py-3 rounded-xl border-2 border-gray-100 focus:border-blue-500 outline-none transition-all shadow-sm bg-white"
                      value={incotermAdvisor.carriageControl}
                      onChange={e => setIncotermAdvisor({...incotermAdvisor, carriageControl: e.target.value})}
                    >
                      <option>Seller (Người bán trả cước)</option>
                      <option>Buyer (Người mua trả cước)</option>
                    </select>
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-gray-700">Risk Transfer Point / Điểm chuyển rủi ro</label>
                    <select 
                      className="w-full px-4 py-3 rounded-xl border-2 border-gray-100 focus:border-blue-500 outline-none transition-all shadow-sm bg-white"
                      value={incotermAdvisor.riskTransfer}
                      onChange={e => setIncotermAdvisor({...incotermAdvisor, riskTransfer: e.target.value})}
                    >
                      <option>At Origin (Tại nơi đi)</option>
                      <option>During Transit (Trong quá trình vận chuyển)</option>
                      <option>At Destination (Tại nơi đến)</option>
                    </select>
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-gray-700">Import Clearance / Thông quan nhập khẩu</label>
                    <select 
                      className="w-full px-4 py-3 rounded-xl border-2 border-gray-100 focus:border-blue-500 outline-none transition-all shadow-sm bg-white"
                      value={incotermAdvisor.importClearance}
                      onChange={e => setIncotermAdvisor({...incotermAdvisor, importClearance: e.target.value})}
                    >
                      <option>Buyer (Người mua làm thủ tục)</option>
                      <option>Seller (Người bán làm thủ tục)</option>
                    </select>
                  </div>
                </div>

                <button 
                  onClick={handleIncotermAdvisor}
                  disabled={incotermAdvisorLoading}
                  className="w-full py-4 bg-blue-600 text-white rounded-2xl font-bold hover:bg-blue-700 transition-all shadow-lg shadow-blue-200 flex items-center justify-center gap-3 disabled:opacity-50"
                >
                  {incotermAdvisorLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Truck className="w-5 h-5" />}
                  Get Recommendation / Nhận tư vấn
                </button>

                {incotermAdvisorResult && (
                  <div className="mt-8 prose prose-blue max-w-none bg-gray-50 p-8 rounded-2xl border border-gray-200 shadow-sm overflow-x-auto">
                    <ReactMarkdown>{incotermAdvisorResult}</ReactMarkdown>
                  </div>
                )}
              </motion.div>
            ) : (
              <motion.div 
                key="report"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
              >
                {!result && !loading && !error && (
              <motion.div 
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="h-full flex flex-col items-center justify-center text-center p-12 border-2 border-dashed border-gray-200 rounded-3xl"
              >
                <div className="bg-gray-100 p-6 rounded-full mb-6">
                  <Info className="w-12 h-12 text-gray-400" />
                </div>
                <h3 className="text-xl font-bold text-gray-900 mb-2">Ready for Analysis</h3>
                <p className="text-gray-500 max-w-sm">
                  Fill in the product and trade details on the left to receive a comprehensive customs advisory report.
                </p>
              </motion.div>
            )}

            {loading && (
              <motion.div 
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="h-full flex flex-col items-center justify-center p-12 bg-white rounded-3xl border border-gray-100 shadow-sm"
              >
                <Loader2 className="w-12 h-12 text-blue-600 animate-spin mb-6" />
                <h3 className="text-xl font-bold text-gray-900 mb-2">Analyzing Trade Scenario...</h3>
                <p className="text-gray-500 animate-pulse">Consulting HS Code databases and VNACCS regulations...</p>
              </motion.div>
            )}

            {error && (
              <motion.div 
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="p-8 bg-red-50 border border-red-100 rounded-3xl text-center"
              >
                <AlertTriangle className="w-12 h-12 text-red-500 mx-auto mb-4" />
                <h3 className="text-lg font-bold text-red-900 mb-2">Analysis Failed</h3>
                <p className="text-red-700">{error}</p>
                <button 
                  onClick={handleAnalyze}
                  className="mt-6 px-6 py-2 bg-red-600 text-white rounded-xl font-semibold hover:bg-red-700 transition-colors"
                >
                  Try Again
                </button>
              </motion.div>
            )}

            {result && (
              <motion.div 
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                className="bg-white rounded-3xl shadow-sm border border-gray-100 overflow-hidden"
              >
                <div className="bg-gray-900 p-6 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <ShieldCheck className="text-blue-400 w-6 h-6" />
                    <h2 className="text-white font-bold text-lg">Expert Advisory Report</h2>
                  </div>
                  <div className="flex items-center gap-4">
                    <button
                      onClick={downloadPDF}
                      disabled={downloading}
                      className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-700 text-white rounded-xl text-sm font-bold transition-all shadow-lg shadow-blue-900/20"
                    >
                      {downloading ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Download className="w-4 h-4" />
                      )}
                      {downloading ? 'Generating...' : 'Download PDF'}
                    </button>
                    <div className="text-[10px] text-gray-400 font-mono uppercase tracking-widest hidden sm:block">
                      Ref: {new Date().toISOString().slice(0, 10).replace(/-/g, '')}-AI
                    </div>
                  </div>
                </div>
                
                <div ref={reportRef} className="p-8 prose prose-slate max-w-none markdown-body bg-white">
                  <ReactMarkdown>{result}</ReactMarkdown>
                </div>

                <div className="bg-gray-50 p-6 border-t border-gray-100">
                  <div className="flex items-start gap-3 text-sm text-gray-500 italic">
                    <AlertTriangle className="w-5 h-5 text-amber-500 flex-shrink-0 mt-0.5" />
                    <p>
                      This analysis is generated by AI based on the provided inputs. Always verify with official customs channels before final declaration.
                    </p>
                  </div>
                </div>
              </motion.div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  </main>

      {/* Footer */}
      <footer className="max-w-7xl mx-auto px-4 mt-12 text-center text-gray-400 text-xs">
        <p>© 2026 Customs Expert VN • Le Oanh 0903187647 • Professional Trade Advisory System</p>
      </footer>
    </div>
  );
}
