// Hand-written fictional content for the Movie DB mock. No real film, person or company is described.
// Movie: [titleEn, titleVi, genreIds, premiseEn, premiseVi, taglineEn, taglineVi]

export const GENRES = [
  [28, 'Action', 'Phim Hành Động'], [12, 'Adventure', 'Phim Phiêu Lưu'], [16, 'Animation', 'Phim Hoạt Hình'],
  [35, 'Comedy', 'Phim Hài'], [80, 'Crime', 'Phim Hình Sự'], [99, 'Documentary', 'Phim Tài Liệu'],
  [18, 'Drama', 'Phim Chính Kịch'], [10751, 'Family', 'Phim Gia Đình'], [14, 'Fantasy', 'Phim Giả Tượng'],
  [36, 'History', 'Phim Lịch Sử'], [27, 'Horror', 'Phim Kinh Dị'], [10402, 'Music', 'Phim Nhạc'],
  [9648, 'Mystery', 'Phim Bí Ẩn'], [10749, 'Romance', 'Phim Lãng Mạn'], [878, 'Science Fiction', 'Phim Khoa Học Viễn Tưởng'],
  [10770, 'TV Movie', 'Chương Trình Truyền Hình'], [53, 'Thriller', 'Phim Gây Cấn'], [10752, 'War', 'Phim Chiến Tranh'],
  [37, 'Western', 'Phim Miền Tây'],
];

export const MOVIES = [
  ['The Lantern Keeper', 'Người Giữ Đèn', [18, 10751], 'An old lighthouse keeper teaches a runaway girl to read the sea before the last storm of the season.', 'Ông lão giữ hải đăng dạy cô bé bỏ nhà đi cách đọc biển trước cơn bão cuối mùa.', 'Some lights are meant to be shared.', 'Có những ngọn đèn sinh ra để sẻ chia.'],
  ['Neon Monsoon', 'Gió Mùa Neon', [28, 80, 53], 'A courier caught in a citywide blackout must deliver a package that three gangs want back.', 'Một shipper kẹt trong đêm cả thành phố mất điện phải giao gói hàng mà ba băng nhóm đều muốn đòi lại.', 'One night. No lights. No mercy.', 'Một đêm. Không đèn. Không khoan nhượng.'],
  ['Paper Moons', 'Trăng Giấy', [16, 10751, 14], 'Two siblings fold paper animals that come alive only under a full moon.', 'Hai chị em gấp những con vật bằng giấy chỉ sống dậy vào đêm trăng tròn.', '', ''],
  ['Orbit of Silence', 'Quỹ Đạo Im Lặng', [878, 18], 'The last engineer on a research station hears a voice on a channel that was shut down years ago.', 'Kỹ sư cuối cùng trên trạm nghiên cứu nghe thấy giọng nói trên một kênh đã ngừng phát từ nhiều năm.', 'Space is not empty.', 'Không gian không hề trống rỗng.'],
  ['Rice Field Rhapsody', 'Khúc Ca Đồng Lúa', [10402, 35], 'A village brass band enters a national contest with borrowed instruments and one week of practice.', 'Ban nhạc kèn của một ngôi làng dự thi toàn quốc với nhạc cụ đi mượn và đúng một tuần tập.', '', ''],
  ['The Ninth Floor', 'Tầng Chín', [27, 9648], 'A night guard notices the elevator keeps stopping at a floor the building does not have.', 'Người bảo vệ ca đêm phát hiện thang máy cứ dừng ở một tầng mà tòa nhà không có.', 'Press nine. If you dare.', 'Bấm số chín. Nếu bạn dám.'],
  ['Harbor of Glass', 'Bến Cảng Thủy Tinh', [18, 10749], 'A glassblower and a ferry captain meet every evening for one summer, never asking each other’s name.', 'Một người thổi thủy tinh và một thuyền trưởng phà gặp nhau mỗi chiều suốt một mùa hè, không ai hỏi tên ai.', '', ''],
  ['Copper Canyon Run', 'Cuộc Đua Hẻm Núi Đồng', [37, 12, 28], 'A retired rider escorts a mapmaker across a canyon claimed by rival mining towns.', 'Một tay đua đã giải nghệ hộ tống người vẽ bản đồ băng qua hẻm núi mà hai thị trấn mỏ tranh giành.', 'The map is worth more than the gold.', 'Tấm bản đồ đáng giá hơn cả vàng.'],
  ['Little Robot, Big Rain', 'Rô-bốt Nhỏ, Mưa To', [16, 878, 10751], 'A cleaning robot leaves its apartment for the first time to find the owner’s lost cat.', 'Chú rô-bốt dọn nhà lần đầu ra khỏi căn hộ để tìm con mèo đi lạc của chủ.', '', ''],
  ['The Quiet Archive', 'Kho Lưu Trữ Lặng Im', [9648, 53], 'A librarian finds that one record in the city archive is rewritten every night.', 'Một thủ thư phát hiện có một hồ sơ trong kho lưu trữ thành phố bị viết lại mỗi đêm.', 'Someone is editing the past.', 'Có ai đó đang sửa lại quá khứ.'],
  ['Summer at Station Twelve', 'Mùa Hè Ở Ga Mười Hai', [35, 10749], 'A trainee ticket seller falls for a passenger who misses the same train every day.', 'Cô nhân viên bán vé thực tập phải lòng hành khách ngày nào cũng lỡ đúng một chuyến tàu.', '', ''],
  ['Iron Delta', 'Châu Thổ Sắt', [10752, 36, 18], 'A radio operator keeps a small delta outpost connected during a long flood season.', 'Người lính truyền tin giữ liên lạc cho một tiền đồn nhỏ giữa châu thổ suốt mùa lũ dài.', '', ''],
  ['Kitchen of Echoes', 'Gian Bếp Vọng Âm', [18, 14], 'A young chef can taste the memories of whoever cooked a dish before her.', 'Cô đầu bếp trẻ nếm được ký ức của người đã nấu món ăn trước mình.', 'Every recipe remembers.', 'Công thức nào cũng biết nhớ.'],
  ['Zero Gravity Zoo', 'Sở Thú Không Trọng Lực', [16, 35, 878], 'Animals on an orbiting zoo plan a great escape when the keeper falls asleep.', 'Các con vật ở sở thú trên quỹ đạo lên kế hoạch vượt ngục khi người trông coi ngủ quên.', '', ''],
  ['The Long Way to Hoi Lake', 'Đường Dài Về Hồ Hội', [12, 18], 'Three old friends walk to the lake where they promised to meet again after forty years.', 'Ba người bạn già đi bộ về hồ nơi họ hẹn gặp lại sau bốn mươi năm.', '', ''],
  ['Static Hearts', 'Trái Tim Nhiễu Sóng', [10749, 10402], 'Two late-night radio hosts on rival stations start answering each other on air.', 'Hai người dẫn chương trình đêm khuya của hai đài đối thủ bắt đầu trả lời nhau ngay trên sóng.', 'Love on a frequency.', 'Tình yêu trên một tần số.'],
  ['Cold Case Ninety-One', 'Hồ Sơ Lạnh 91', [80, 9648, 18], 'A detective on her last week reopens a case her father could never close.', 'Nữ thanh tra trong tuần làm việc cuối mở lại vụ án mà cha cô chưa bao giờ khép được.', '', ''],
  ['The Kite Republic', 'Cộng Hòa Diều Giấy', [10751, 35, 12], 'Children of a seaside town declare their own country on a sandbar for one weekend.', 'Lũ trẻ ở thị trấn ven biển tuyên bố lập quốc gia riêng trên một cồn cát trong đúng một cuối tuần.', '', ''],
  ['Ash and Lotus', 'Tro Và Sen', [36, 18], 'A potter rebuilds her family kiln after a war, one bowl at a time.', 'Người thợ gốm dựng lại lò nung của gia đình sau chiến tranh, từng chiếc bát một.', '', ''],
  ['Firewall', 'Tường Lửa', [53, 28, 878], 'A junior security analyst is the only one awake when a bank’s systems start talking back.', 'Nhân viên an ninh mạng tập sự là người duy nhất còn thức khi hệ thống ngân hàng bắt đầu tự trả lời.', 'Access denied. To everyone.', 'Từ chối truy cập. Với tất cả mọi người.'],
  ['Mango Season', 'Mùa Xoài', [35, 10751], 'A family reunion goes wrong when everyone claims the grandmother’s mango tree.', 'Buổi họp mặt gia đình rối tung khi ai cũng đòi cây xoài của bà.', '', ''],
  ['Beneath the Pale Tide', 'Dưới Con Nước Nhạt', [27, 14], 'Fishermen pull up a bell that rings on its own every high tide.', 'Ngư dân kéo lên một chiếc chuông tự ngân mỗi khi nước lớn.', '', ''],
  ['Ledger of Kings', 'Sổ Cái Của Các Vua', [36, 10752, 12], 'A royal accountant discovers the treasury is funding both sides of a war.', 'Viên quan giữ sổ sách phát hiện ngân khố đang chu cấp cho cả hai phe của một cuộc chiến.', '', ''],
  ['Pixel Grandma', 'Bà Ngoại Điểm Ảnh', [16, 35, 10751], 'A grandmother learns to play her grandson’s online game and becomes its best player.', 'Bà ngoại học chơi trò chơi trực tuyến của cháu và trở thành người chơi giỏi nhất.', '', ''],
  ['The Bridge at Dawn', 'Cây Cầu Lúc Bình Minh', [18, 10749, 36], 'Two engineers from opposite banks must finish a bridge before the river floods.', 'Hai kỹ sư ở hai bờ sông phải hoàn thành cây cầu trước khi lũ về.', '', ''],
  ['Echo Protocol', 'Giao Thức Vọng', [878, 53], 'An astronaut wakes up on day one of a mission she is sure she already finished.', 'Nữ phi hành gia tỉnh dậy vào ngày đầu của nhiệm vụ mà cô chắc chắn mình đã hoàn thành.', 'Repeat until done.', 'Lặp lại cho tới khi xong.'],
  ['Street Food Kings', 'Vua Ẩm Thực Đường Phố', [99, 35], 'A light-hearted look at night markets through the eyes of five fictional food stall owners.', 'Góc nhìn vui vẻ về chợ đêm qua câu chuyện của năm chủ quầy ăn hư cấu.', '', ''],
  ['Midnight Tailor', 'Thợ May Lúc Nửa Đêm', [14, 9648], 'A tailor sews clothes that make the wearer briefly invisible, and a thief orders a suit.', 'Người thợ may may những bộ đồ khiến người mặc tàng hình trong chốc lát, và một tên trộm đặt may vest.', '', ''],
  ['Thunder Valley', 'Thung Lũng Sấm', [28, 12], 'A park ranger and a lost hiker race a landslide down a mountain valley.', 'Một kiểm lâm và người leo núi lạc đường chạy đua với trận sạt lở xuống thung lũng.', 'Run downhill. Faster.', 'Chạy xuống núi. Nhanh hơn nữa.'],
  ['A Letter for Mr. Bao', 'Lá Thư Gửi Ông Bảo', [18], 'A postman spends a year delivering letters to a man who never opens his door.', 'Người đưa thư mất một năm giao thư cho một ông lão không bao giờ mở cửa.', '', ''],
  ['Ghost Signal', 'Tín Hiệu Ma', [27, 878], 'Students fixing an old satellite dish receive a broadcast from their own future.', 'Nhóm sinh viên sửa chảo vệ tinh cũ bắt được chương trình phát từ chính tương lai của họ.', '', ''],
  ['The Last Ferry Home', 'Chuyến Phà Cuối Về Nhà', [18, 10751], 'On the eve of the new year, strangers share the final ferry crossing and their stories.', 'Đêm giao thừa, những người xa lạ đi chung chuyến phà cuối và kể cho nhau nghe chuyện đời.', '', ''],
  ['Sugarcane Detective', 'Thám Tử Mía Đường', [80, 35], 'A juice vendor solves petty crimes at the market using only what she overhears.', 'Cô bán nước mía phá các vụ trộm vặt ở chợ chỉ nhờ những gì nghe lỏm được.', '', ''],
  ['Crown of Salt', 'Vương Miện Muối', [14, 12, 28], 'A salt farmer’s son must return a stolen crown to a kingdom under the sea.', 'Con trai người làm muối phải trả chiếc vương miện bị đánh cắp về vương quốc dưới biển.', 'The sea wants it back.', 'Biển muốn đòi lại.'],
  ['Night Shift Symphony', 'Bản Giao Hưởng Ca Đêm', [10402, 18], 'Hospital workers form an orchestra to play for patients who cannot sleep.', 'Nhân viên bệnh viện lập dàn nhạc chơi cho những bệnh nhân không ngủ được.', '', ''],
  ['Red Dust Highway', 'Xa Lộ Bụi Đỏ', [28, 80], 'Two truck drivers discover their cargo is evidence in a case nobody wants solved.', 'Hai tài xế xe tải phát hiện hàng mình chở là chứng cứ của vụ án mà không ai muốn phá.', '', ''],
  ['The Gardener of Mars', 'Người Làm Vườn Trên Sao Hỏa', [878, 10751], 'A botanist and her daughter grow the first tree inside a dome on Mars.', 'Nhà thực vật học và con gái trồng cái cây đầu tiên trong mái vòm trên Sao Hỏa.', '', ''],
  ['Fog over Tam Dao', 'Sương Phủ Tam Đảo', [9648, 10749], 'A writer rents a mountain house and finds unsent letters hidden in the walls.', 'Một nhà văn thuê căn nhà trên núi và tìm thấy những lá thư chưa gửi giấu trong tường.', '', ''],
  ['Rooftop Football Club', 'Câu Lạc Bộ Bóng Đá Sân Thượng', [35, 18], 'Office workers start a five-a-side team on the roof of their building to save it from demolition.', 'Dân văn phòng lập đội bóng năm người trên sân thượng để cứu tòa nhà khỏi bị phá dỡ.', '', ''],
  ['The Clockmaker’s Promise', 'Lời Hứa Của Thợ Đồng Hồ', [14, 18, 10751], 'A clockmaker builds a clock that can pause one minute for the person who winds it.', 'Người thợ đồng hồ làm ra chiếc đồng hồ dừng được một phút cho người lên dây.', '', ''],
];

const FAMILY = ['Nguyễn', 'Trần', 'Lê', 'Phạm', 'Hoàng', 'Vũ', 'Đặng', 'Bùi', 'Đỗ', 'Ngô'];
const GIVEN = ['An', 'Bảo', 'Chi', 'Dũng', 'Hà', 'Khoa', 'Lan', 'Minh', 'Ngọc', 'Phúc', 'Quân', 'Thảo', 'Tùng', 'Vy'];
const INTL = ['Mara Quill', 'Theo Lindqvist', 'Iris Calloway', 'Rafael Montoya', 'Hana Okabe', 'Leo Marchetti',
  'Nadia Varga', 'Owen Pryce', 'Sofia Brandt', 'Kai Takeda', 'Elena Ruiz', 'Felix Dorne', 'Aiko Hoshino', 'Jonah Reyes',
  'Greta Holm', 'Mateo Silva', 'Yuki Arai', 'Clara Benoit', 'Idris Cole', 'Lena Novak'];
export const PEOPLE_NAMES = [...INTL, ...FAMILY.flatMap((f, i) => [`${f} ${GIVEN[i]}`, `${f} ${GIVEN[(i + 5) % GIVEN.length]} ${GIVEN[(i + 9) % GIVEN.length]}`])].slice(0, 40);

export const PLACES = ['Hà Nội, Việt Nam', 'Đà Nẵng, Việt Nam', 'TP. Hồ Chí Minh, Việt Nam', 'Huế, Việt Nam', 'Lyon, France',
  'Osaka, Japan', 'Valencia, Spain', 'Toronto, Canada', 'Melbourne, Australia', 'Gothenburg, Sweden'];

export const COMPANIES = [
  ['Lotus Bay Pictures', 'Hà Nội', 'VN'], ['Paper Crane Animation', 'Đà Nẵng', 'VN'], ['Northlight Studio', 'Toronto', 'CA'],
  ['Saigon Night Films', 'TP. Hồ Chí Minh', 'VN'], ['Blue Kettle Productions', 'Lyon', 'FR'], ['Harborline Media', 'Osaka', 'JP'],
  ['Red Lantern Works', 'Huế', 'VN'], ['Open Field Documentary', 'Melbourne', 'AU'],
];
