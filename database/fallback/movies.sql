-- Fallback demo movies generated from TMDB API v3 on 2026-12-25T07:12:46.067Z.
-- Source region: VN; language: vi-VN. Poster and trailer URLs point at external services.
-- This block only adds movies/genres; it does not touch the demo movies 1-5 or any showtime/booking fixture.
-- Usage: psql "$DATABASE_URL" --single-transaction -f database/fallback/movies.sql
SET search_path = cinema_core, extensions, public, pg_catalog;

WITH fallback_movies (id, title, slug, synopsis, poster_url, trailer_url, duration_minutes, age_rating, release_date, status) AS (
  VALUES
    (md5('cinema-fallback:movie:1003596')::uuid, 'Avengers: Ngày Tận Thế', 'avengers-doomsday-1003596', 'Avengers: Doomsday theo chân những người hùng được yêu mến đến từ ba vũ trụ khác nhau, khi họ bị cuốn vào một hành trình va chạm sinh tử và phải đối mặt với một mối đe dọa mang tính sống còn chưa từng có trong lịch sử.', 'https://image.tmdb.org/t/p/w500/inryWtGNy6AYmZgV8qhMF1F9YUY.jpg', 'https://www.youtube.com/watch?v=msxsRECi7F8', 165, 'T13', DATE '2026-12-16', 'now_showing'),
    (md5('cinema-fallback:movie:1170608')::uuid, 'Dune: Hành Tinh Cát - Phần Ba', 'dune-part-three-1170608', 'Lấy bối cảnh gần hai thập kỷ sau khi Paul Atreides nắm quyền kiểm soát Đế chế, giờ đây, khi đã trở thành một Hoàng đế tàn nhẫn, Paul phải đối mặt với những hậu quả từ chính sự cai trị của mình. Những đồng minh cũ trở lại, những mối đe dọa mới trỗi dậy, và cả sự phản bội luôn lẩn khuất trong bóng tối. Bị ám ảnh bởi viễn cảnh Đế chế sụp đổ cùng sự trở lại của một người anh từng yêu thương, Paul bị cuốn vào một âm mưu hủy diệt - mà trung tâm của bí mật ấy lại chính là Chani. Cuộc nổi dậy dần nhen nhóm, những kẻ thù ngày một áp sát. Chính lúc này đây, Paul sẽ phải đối diện với cái giá thực sự của quyền lực, đánh đổi bằng định mệnh của những người quan trọng nhất cuộc đời anh.', 'https://image.tmdb.org/t/p/w500/dsxmCGa2gxxtHO20G3T6W5OgcXE.jpg', 'https://www.youtube.com/watch?v=mWjLTxrXsxk', 150, 'T13', DATE '2026-12-15', 'now_showing'),
    (md5('cinema-fallback:movie:969681')::uuid, 'Người Nhện: Khởi Đầu Mới', 'spider-man-brand-new-day-969681', 'Không còn Tony Stark, MJ hay Ned kề cận, Peter buộc phải đơn thân độc mã đối diện với phe đối đầu bí ẩn. Tuy nhiên, khi áp lực ngày càng gia tăng, nó kích hoạt một sự biến đổi thể chất bất ngờ, đe dọa chính sự tồn tại của anh. Đồng thời, một chuỗi tội phạm bí ẩn mới xuất hiện, kéo theo một trong những mối đe dọa mạnh mẽ nhất mà Spider-Man từng đối mặt.', 'https://image.tmdb.org/t/p/w500/wqGZVSCUSXE92WH2zyol2REaqT4.jpg', 'https://www.youtube.com/watch?v=RKev8MVJViU', 150, 'T13', DATE '2026-07-29', 'now_showing'),
    (md5('cinema-fallback:movie:1368337')::uuid, 'The Odyssey', 'the-odyssey-1368337', 'Câu chuyện theo chân Odysseus trong hành trình kéo dài 10 năm trở về nhà sau cuộc chiến thành Troy, nơi ông phải đối mặt với các vị thần, quái vật và vô vàn thử thách, đồng thời nỗ lực đoàn tụ với vợ và giành lại vương quốc của mình.', 'https://image.tmdb.org/t/p/w500/7876PK6gosE13Uq1B6nRxf7AJLT.jpg', 'https://www.youtube.com/watch?v=o4s236zGkMM', 173, 'T16', DATE '2026-07-15', 'now_showing'),
    (md5('cinema-fallback:movie:693134')::uuid, 'Hành Tinh Cát: Phần Hai', 'dune-part-two-693134', 'Hãy theo chân hành trình của Paul Atreides khi anh ấy cùng với Chani và những người Fremen trên con đường trả thù những kẻ đã âm mưu phá hủy gia đình của anh. Đối diện với sự lựa chọn giữa tình yêu của đời mình và số phận của vũ trụ rộng lớn, Paul phải cố ngăn chặn một tương lai kinh khủng chỉ có anh mới nhìn thấy được.', 'https://image.tmdb.org/t/p/w500/8QdnKQyZDlN6rBSrfU1V5PctfUu.jpg', 'https://www.youtube.com/watch?v=_DS9QpvtAjE', 167, 'T13', DATE '2024-02-27', 'now_showing'),
    (md5('cinema-fallback:movie:438631')::uuid, 'Hành Tinh Cát', 'dune-438631', 'Là chuyến hành trình sử thi đầy cảm xúc của Paul Atreides – một chàng thanh niên trẻ tài ba xuất chúng được sinh ra với một sứ mệnh vĩ đại vượt ngoài tầm hiểu biết của chính bản thân anh. Paul đã phải du hành tới hành tinh nguy hiểm nhất trong Vũ trụ để đảm bảo được tương lai cho gia đình cũng như những người dân của anh ấy. Khi các thế lực tàn độc bắt đầu lao vào cuộc xung đột nhằm tranh giành độc quyền nguồn tài nguyên có giá trị nhất hành tinh – thứ nhiên liệu quý giá có khả năng kích hoạt những tiềm năng lớn nhất của nhân loại – chỉ những người chiến thắng được nỗi sợ hãi của mình mới có thể sống sót.', 'https://image.tmdb.org/t/p/w500/kZpP3t5wxOlHscZiDP3LuhuvkiI.jpg', 'https://www.youtube.com/watch?v=M5m4bARNPOw', 155, 'T13', DATE '2021-09-15', 'now_showing'),
    (md5('cinema-fallback:movie:299536')::uuid, 'Avengers: Cuộc Chiến Vô Cực', 'avengers-infinity-war-299536', 'Sau chuyến hành trình độc nhất vô nhị không ngừng mở rộng và phát triển vụ trũ điện ảnh Marvel, bộ phim Avengers: Cuộc Chiến Vô Cực sẽ mang đến màn ảnh trận chiến cuối cùng khốc liệt nhất mọi thời đại. Biệt đội Avengers và các đồng minh siêu anh hùng của họ phải chấp nhận hy sinh tất cả để có thể chống lại kẻ thù hùng mạnh Thanos trước tham vọng hủy diệt toàn bộ vũ trụ của hắn.', 'https://image.tmdb.org/t/p/w500/8gHc1cthgTOkmMiOREodCVZgJ7P.jpg', 'https://www.youtube.com/watch?v=DKqu9qc-5f4', 149, 'T13', DATE '2018-04-25', 'now_showing'),
    (md5('cinema-fallback:movie:157336')::uuid, 'Hố Đen Tử Thần', 'interstellar-157336', 'Interstellar nói về chuyến hành trình đi tìm một hành tinh mới cho loài người trú ngụ khi mà Trái Đất dần dần không còn là nơi an toàn và sự sống thì đang chết dần với những dịch bệnh trên các loại cây lương thực, đe dọa đến sự tồn tại của loài người một cách mạnh mẽ. Chúng ta sẽ đi theo hành trình của phi hành đoàn gồm Copper, Amelia cùng các thành viên khác trong việc giải cứu các phi hành gia khác đã lên đường khám phá các hành tinh mới để tìm ra hành tinh mới cho loài người trú ngụ', 'https://image.tmdb.org/t/p/w500/if4TI9LbqNIrzkoOgWjX5PZYDYe.jpg', 'https://www.youtube.com/watch?v=QqSp_dwslro', 169, 'T13', DATE '2014-11-04', 'now_showing'),
    (md5('cinema-fallback:movie:687163')::uuid, 'Thoát Khỏi Tận Thế', 'project-hail-mary-687163', 'Mất trí nhớ và lạc lõng trên một con tàu vũ trụ, một phi hành gia khám phá ra rằng anh là hy vọng duy nhất của nhân loại trước bờ vực tuyệt chủng. Một liên minh bất ngờ được hình thành, nắm giữ vận mệnh của tất cả.', 'https://image.tmdb.org/t/p/w500/7NzV9SN5ocWzMrdQw9fFDgLYVJC.jpg', 'https://www.youtube.com/watch?v=RMnv3zqNWTQ', 157, 'T13', DATE '2026-03-15', 'now_showing'),
    (md5('cinema-fallback:movie:1423191')::uuid, 'Vùng Đất Quỷ Dữ', 'resident-evil-1423191', 'Người chuyển phát nhanh y tế Bryan vô tình thấy mình đang chiến đấu để sinh tồn khi một đêm kinh hoàng định mệnh ập xuống xung quanh anh trong hỗn loạn.', 'https://image.tmdb.org/t/p/w500/jlFMvLuzjwt7aI1QVtiNVnFHNBe.jpg', 'https://www.youtube.com/watch?v=2flaT7JNc-U', 94, 'T16', DATE '2026-09-16', 'now_showing'),
    (md5('cinema-fallback:movie:299534')::uuid, 'Avengers: Hồi Kết', 'avengers-endgame-299534', 'Sau sự kiện hủy diệt tàn khốc, vũ trụ chìm trong cảnh hoang tàn. Với sự trợ giúp của những đồng minh còn sống sót, biệt đội siêu anh hùng Avengers tập hợp một lần nữa để đảo ngược hành động của Thanos và khôi phục lại trật tự của vũ trụ.', 'https://image.tmdb.org/t/p/w500/8go3YE9sBMQaCXEx23j6BAfeuxd.jpg', 'https://www.youtube.com/watch?v=4sZj4aeYUCA', 180, 'T13', DATE '2019-04-24', 'now_showing'),
    (md5('cinema-fallback:movie:1339713')::uuid, 'Ám Ảnh', 'obsession-1339713', 'Sau khi bẻ gãy "Liễu Ước Nguyện" thần bí để có được người mình thầm yêu, gã si tình rốt cuộc cũng cầu được ước thấy, để rồi kinh hãi nhận ra cái giá tăm tối phía sau lời ước đó.', 'https://image.tmdb.org/t/p/w500/15qLAM3QM8DoPL9Fps4JOTdqWqt.jpg', 'https://www.youtube.com/watch?v=rZF4vNv36Dw', 109, 'T16', DATE '2026-05-13', 'now_showing'),
    (md5('cinema-fallback:movie:155')::uuid, 'Kỵ Sĩ Bóng Đêm', 'the-dark-knight-155', 'Người Dơi bước vào giai đoạn cam go nhất trong cuộc chiến chống lại cái ác khi tên tội phạm bậc thầy The Joker xuất hiện. Các tay trùm thuê The Joker giết Người Dơi để trả thù cho chỗ tài sản phi pháp bị anh lật tẩy. Tiếp tay cho The Joker là toàn bộ tội phạm ở thành phố Gotham, những kẻ đang bị bộ ba Người Dơi - Trung úy Gordon - Luật sư Harvey Dent thu hẹp đất sống. Hàng loạt vụ tấn công xảy ra khiến Người Dơi lúng túng. Các quan chức bị sát hại, người dân không dám ra đường buổi tối vì sợ bị giết, mọi lối ra vào thành phố Gotham bị phong tỏa. Tất cả đều do một tay The Joker sắp đặt.', 'https://image.tmdb.org/t/p/w500/7EfSqviKvXwbiGhUjHyUBGVdoiW.jpg', 'https://www.youtube.com/watch?v=zHEQs2KB25s', 152, 'T13', DATE '2008-07-16', 'now_showing'),
    (md5('cinema-fallback:movie:671')::uuid, 'Harry Potter và Hòn Đá Phù Thủy', 'harry-potter-and-the-philosopher-s-stone-671', 'Harry Potter và Hòn Đá Phù Thủy là bộ phim đầu tiên trong series phim “Harry Potter” được xây dựng dựa trên tiểu thuyết của nhà văn J.K.Rowling. Nhân vật chính của phim, Harry Potter - một cậu bé 11 tuổi sau khi mồ côi cha mẹ đã bị gửi đến nhà dì dượng của mình, gia đình Dursley. Tuy nhiên, cậu bé bị ngược đãi và không hề biết về thân phận thực sự của mình. Vào sinh nhật thứ 11 của Harry, một người lai khổng lồ là Rubeus Hagrid đã đến tìm cậu bé để đưa cậu về trường Pháp Thuật Hogwarts. Lúc này, Harry mới biết được mình là phù thủy và một phần câu chuyện về cha mẹ mình, những người đã bị Voldemort giết hại. Cùng với trí thông minh và lòng dũng cảm, cậu bé đã cùng những người bạn của mình khám phá những điều bí mật nguy hiểm về thế giới của phép thuật...', 'https://image.tmdb.org/t/p/w500/9Mi8yPrkA0EefbVyE0CHs8tajsg.jpg', 'https://www.youtube.com/watch?v=Ow0pZlPoe6M', 152, 'P', DATE '2001-11-16', 'now_showing'),
    (md5('cinema-fallback:movie:634649')::uuid, 'Người Nhện: Không Còn Nhà', 'spider-man-no-way-home-634649', 'Peter Parker đã bị lộ mặt và không còn có thể tách biệt cuộc sống bình thường của mình với những yêu cầu cao của việc trở thành một Siêu anh hùng. Khi anh ta yêu cầu sự giúp đỡ từ Doctor Strange, mọi thứ càng trở nên nguy hiểm hơn, buộc anh ta phải khám phá ra ý nghĩa thực sự của việc trở thành Người Nhện.', 'https://image.tmdb.org/t/p/w500/y4SQ2dJ1y2LBUnxTH7hCe8sr29c.jpg', 'https://www.youtube.com/watch?v=o4NzWTNqSto', 148, 'T13', DATE '2021-12-15', 'now_showing'),
    (md5('cinema-fallback:movie:1263337')::uuid, 'Trái Tim Quái Thú', 'heart-of-the-beast-1263337', 'Sau một vụ tai nạn máy bay kinh hoàng, sĩ quan Lực lượng Đặc nhiệm James Belmont (Brad Pitt) và chú chó chiến đấu Odin bị mắc kẹt giữa vùng hoang dã sâu thẳm của Alaska. Từ đó, họ buộc phải cùng nhau bước vào cuộc chiến sinh tồn khốc liệt trước thiên nhiên khắc nghiệt. Từ đạo diễn danh tiếng David Ayer, Trái Tim Quái Thú là một bộ phim phiêu lưu đầy căng thẳng, khai thác mối gắn kết không thể tách rời giữa một người đàn ông và người bạn thân thiết nhất của mình, khi cả hai phải đối mặt với trận chiến lớn nhất cuộc đời.', 'https://image.tmdb.org/t/p/w500/2nVdUaSsD4cV2GwwZpuXbiHIXM.jpg', 'https://www.youtube.com/watch?v=_1F2MrfQLjo', 101, 'T13', DATE '2026-09-23', 'now_showing'),
    (md5('cinema-fallback:movie:99861')::uuid, 'Avengers: Đế Chế Ultron', 'avengers-age-of-ultron-99861', 'Avengers: Age of Ultron tiếp nối các sự kiện xảy ra trong Captain America: The Winter Soldier ra mắt hè 2014. Kẻ thù của Biệt đội siêu anh hùng lần này là Ultron – một robot với trí tuệ nhân tạo, những năng lực siêu nhiên mạnh hơn bất kỳ ai trong The Avenger và có dã tâm chia rẽ nội bộ biệt đội nhằm thôn tính Trái Đất. Hắn được tạo ra từ phòng thí nghiệm của Tony Stark với mụ đích ban đầu là một hệ thống đặc biệt với mục đích gìn giữ hòa bình thế giới nhưng do Người Sắt sơ suất đã để mọi thứ vượt ra khỏi tầm kiểm soát, đẩy số phận của loài người lâm vào tình cảnh ngàn cân treo sợi tóc. Một lần nữa, những siêu anh hùng quả cảm - Iron Man, Captain America, Thor, The Incredible Hulk, Black Widow và Hawkeye - tiếp tục hợp tác để ngăn chặn kẻ thù. Trong hành trình bảo vệ hòa bình, nhóm kết nạp thêm hai thành viên: Wanda Maxioff và Pietro Maxioff – cặp song sinh bí hiểm và sở hữu một nguồn sức mạnh lớn lao, cũng như gặp lại một người bạn cũ trong hình dạng hoàn toàn mới có tên The Vision.', 'https://image.tmdb.org/t/p/w500/8j5ARDxYgeyuPjkwQIkcmMU8x7I.jpg', 'https://www.youtube.com/watch?v=zDfYcNMpYjA', 141, 'T13', DATE '2015-04-22', 'now_showing'),
    (md5('cinema-fallback:movie:533535')::uuid, 'Deadpool và Wolverine', 'deadpool-wolverine-533535', 'Wade Wilson, chán nản, đang cố gắng sống cuộc đời bình thường sau những ngày làm lính đánh thuê không mấy lương thiện, Deadpool. Nhưng khi quê hương của anh đứng trước nguy cơ diệt vong, Wade buộc phải khoác lại bộ đồ một lần nữa, cùng với một Wolverine còn miễn cưỡng hơn.', 'https://image.tmdb.org/t/p/w500/lfY2CfmxyN9OvxmFuap6aejViJn.jpg', 'https://www.youtube.com/watch?v=WXLunaC5nWk', 128, 'T16', DATE '2024-07-24', 'now_showing'),
    (md5('cinema-fallback:movie:496243')::uuid, 'Ký Sinh Trùng', 'movie-496243', 'Bộ phim xoay quanh hai gia đình hoàn toàn trái ngược: một bên vô cùng giàu có, còn một bên luôn sống trong cảnh nghèo túng. Họ tình cờ gặp gỡ và quen biết nhau sau một biến cố không ngờ.', 'https://image.tmdb.org/t/p/w500/zZydO1LhMhqDAMM86JUi241wT7X.jpg', 'https://www.youtube.com/watch?v=o3ESQWArU2w', 132, 'T16', DATE '2019-05-30', 'now_showing'),
    (md5('cinema-fallback:movie:597')::uuid, 'Titanic', 'titanic-597', 'Rose DeWitt Bukater, 101 tuổi, hồi nhớ về khoảng thời gian của bà trên tàu Titanic vào 84 năm trước . Khi bà còn là một cô gái trẻ lên tàu Titanic cùng mẹ và chồng sắp cưới. Định mệnh cho cô gặp Jack Dawson, một chàng họa sĩ trẻ tài năng. Rose kể toàn bộ câu chuyện của họ trên chuyến hành trình định mệnh đầu tiên và cuối cùng của Titanic vào ngày 15 tháng 4 năm 1912.', 'https://image.tmdb.org/t/p/w500/yC2waNaokYeCRHSsYMB8DJK7rGS.jpg', 'https://www.youtube.com/watch?v=gs5GwXOgumc', 194, 'T13', DATE '1997-12-18', 'now_showing')
)
INSERT INTO movies (id, title, slug, synopsis, poster_url, trailer_url, duration_minutes, age_rating, release_date, status)
SELECT * FROM fallback_movies
ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  synopsis = EXCLUDED.synopsis,
  poster_url = EXCLUDED.poster_url,
  trailer_url = EXCLUDED.trailer_url,
  duration_minutes = EXCLUDED.duration_minutes,
  age_rating = EXCLUDED.age_rating,
  release_date = EXCLUDED.release_date,
  status = EXCLUDED.status;

INSERT INTO genres (name)
SELECT name FROM (VALUES
  ('Chính kịch'), ('Giả tưởng'), ('Giật gân'), ('Hài'), ('Hành động'), ('Hình sự'), ('Khoa học viễn tưởng'), ('Kinh dị'), ('Lãng mạn'), ('Phiêu lưu')
) AS fallback_genres(name)
ON CONFLICT (name) DO NOTHING;

WITH fallback_movie_genres (movie_id, genre_name) AS (
  VALUES
  (md5('cinema-fallback:movie:1003596')::uuid, 'Khoa học viễn tưởng'),
  (md5('cinema-fallback:movie:1003596')::uuid, 'Hành động'),
  (md5('cinema-fallback:movie:1003596')::uuid, 'Phiêu lưu'),
  (md5('cinema-fallback:movie:1170608')::uuid, 'Khoa học viễn tưởng'),
  (md5('cinema-fallback:movie:1170608')::uuid, 'Chính kịch'),
  (md5('cinema-fallback:movie:1170608')::uuid, 'Hành động'),
  (md5('cinema-fallback:movie:969681')::uuid, 'Khoa học viễn tưởng'),
  (md5('cinema-fallback:movie:969681')::uuid, 'Hành động'),
  (md5('cinema-fallback:movie:969681')::uuid, 'Phiêu lưu'),
  (md5('cinema-fallback:movie:1368337')::uuid, 'Phiêu lưu'),
  (md5('cinema-fallback:movie:1368337')::uuid, 'Hành động'),
  (md5('cinema-fallback:movie:1368337')::uuid, 'Giả tưởng'),
  (md5('cinema-fallback:movie:693134')::uuid, 'Khoa học viễn tưởng'),
  (md5('cinema-fallback:movie:693134')::uuid, 'Phiêu lưu'),
  (md5('cinema-fallback:movie:438631')::uuid, 'Khoa học viễn tưởng'),
  (md5('cinema-fallback:movie:438631')::uuid, 'Phiêu lưu'),
  (md5('cinema-fallback:movie:299536')::uuid, 'Phiêu lưu'),
  (md5('cinema-fallback:movie:299536')::uuid, 'Hành động'),
  (md5('cinema-fallback:movie:299536')::uuid, 'Khoa học viễn tưởng'),
  (md5('cinema-fallback:movie:157336')::uuid, 'Phiêu lưu'),
  (md5('cinema-fallback:movie:157336')::uuid, 'Chính kịch'),
  (md5('cinema-fallback:movie:157336')::uuid, 'Khoa học viễn tưởng'),
  (md5('cinema-fallback:movie:687163')::uuid, 'Khoa học viễn tưởng'),
  (md5('cinema-fallback:movie:687163')::uuid, 'Phiêu lưu'),
  (md5('cinema-fallback:movie:687163')::uuid, 'Hài'),
  (md5('cinema-fallback:movie:1423191')::uuid, 'Kinh dị'),
  (md5('cinema-fallback:movie:1423191')::uuid, 'Khoa học viễn tưởng'),
  (md5('cinema-fallback:movie:1423191')::uuid, 'Phiêu lưu'),
  (md5('cinema-fallback:movie:299534')::uuid, 'Phiêu lưu'),
  (md5('cinema-fallback:movie:299534')::uuid, 'Khoa học viễn tưởng'),
  (md5('cinema-fallback:movie:299534')::uuid, 'Hành động'),
  (md5('cinema-fallback:movie:1339713')::uuid, 'Kinh dị'),
  (md5('cinema-fallback:movie:1339713')::uuid, 'Giật gân'),
  (md5('cinema-fallback:movie:155')::uuid, 'Hành động'),
  (md5('cinema-fallback:movie:155')::uuid, 'Giật gân'),
  (md5('cinema-fallback:movie:155')::uuid, 'Hình sự'),
  (md5('cinema-fallback:movie:671')::uuid, 'Phiêu lưu'),
  (md5('cinema-fallback:movie:671')::uuid, 'Giả tưởng'),
  (md5('cinema-fallback:movie:634649')::uuid, 'Hành động'),
  (md5('cinema-fallback:movie:634649')::uuid, 'Phiêu lưu'),
  (md5('cinema-fallback:movie:634649')::uuid, 'Khoa học viễn tưởng'),
  (md5('cinema-fallback:movie:1263337')::uuid, 'Phiêu lưu'),
  (md5('cinema-fallback:movie:1263337')::uuid, 'Giật gân'),
  (md5('cinema-fallback:movie:99861')::uuid, 'Hành động'),
  (md5('cinema-fallback:movie:99861')::uuid, 'Phiêu lưu'),
  (md5('cinema-fallback:movie:99861')::uuid, 'Khoa học viễn tưởng'),
  (md5('cinema-fallback:movie:533535')::uuid, 'Hành động'),
  (md5('cinema-fallback:movie:533535')::uuid, 'Hài'),
  (md5('cinema-fallback:movie:533535')::uuid, 'Khoa học viễn tưởng'),
  (md5('cinema-fallback:movie:496243')::uuid, 'Hài'),
  (md5('cinema-fallback:movie:496243')::uuid, 'Giật gân'),
  (md5('cinema-fallback:movie:496243')::uuid, 'Chính kịch'),
  (md5('cinema-fallback:movie:597')::uuid, 'Chính kịch'),
  (md5('cinema-fallback:movie:597')::uuid, 'Lãng mạn')
)
INSERT INTO movie_genres (movie_id, genre_id)
SELECT mapping.movie_id, genre.id
FROM fallback_movie_genres mapping
JOIN genres genre ON genre.name = mapping.genre_name
ON CONFLICT DO NOTHING;
